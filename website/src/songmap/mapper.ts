import { analyzeCycles } from './analyze';
import type { Cell, Layer, LayerSource, SongMapSnapshot, Warning } from './types';
import { findWarnings } from './warnings';

const CHUNK = 4;

export type Scheduler = (work: (timeLeft: () => number) => void) => void;

/** Runs work in idle time, in slices short enough to keep the audio clock on time. */
export const idleScheduler: Scheduler = (work) => {
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback((deadline) => work(() => Math.min(deadline.timeRemaining(), 6)), { timeout: 200 });
  } else {
    setTimeout(() => {
      const end = performance.now() + 6;
      work(() => end - performance.now());
    }, 0);
  }
};

/** Fills in each layer's cells incrementally, reusing the cells of layers whose code did not change. */
export class SongMapper {
  private cache = new Map<string, Array<Cell | undefined>>();
  private sources: LayerSource[] = [];
  private masks = new Map<string, boolean[]>();
  private length = 0;
  private scheduled = false;
  private paused = false;

  constructor(
    private onChange: (snapshot: SongMapSnapshot) => void,
    private schedule: Scheduler = idleScheduler,
  ) {}

  update(sources: LayerSource[], length: number, masks = new Map<string, boolean[]>()) {
    const keep = new Set(sources.map((source) => source.key));
    for (const key of this.cache.keys()) if (!keep.has(key)) this.cache.delete(key);
    for (const { key } of sources) if (!this.cache.has(key)) this.cache.set(key, []);
    this.sources = sources;
    this.masks = masks;
    this.length = length;
    this.emit();
    this.kick();
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    if (!paused) this.kick();
  }

  flush() {
    while (this.step(() => Infinity));
    this.emit();
  }

  snapshot(): SongMapSnapshot {
    const layers: Layer[] = this.sources.map(({ pattern: _, ...source }) => ({
      ...source,
      cells: Array.from({ length: this.length }, (_, cycle) => this.cache.get(source.key)![cycle]),
    }));
    const done = layers.reduce((sum, layer) => sum + layer.cells.filter(Boolean).length, 0);
    const warnings: Warning[] = findWarnings(layers, this.length, this.masks);
    return { layers, length: this.length, done, total: this.length * layers.length, warnings };
  }

  private next() {
    for (let from = 0; from < this.length; from += CHUNK) {
      for (const source of this.sources) {
        if (!this.cache.get(source.key)![from]) return { source, from, to: Math.min(from + CHUNK, this.length) };
      }
    }
    return null;
  }

  private step(timeLeft: () => number) {
    let worked = false;
    for (let job = this.next(); job && timeLeft() > 0; job = this.next()) {
      const { source, from, to } = job;
      const cells = this.cache.get(source.key)!;
      try {
        analyzeCycles(source.pattern, from, to, source.random).forEach((cell, i) => (cells[from + i] = cell));
      } catch {
        for (let cycle = from; cycle < to; cycle++)
          cells[cycle] = { count: 0, low: null, high: null, energy: 0, maybe: true };
      }
      worked = true;
    }
    return worked && this.next() !== null;
  }

  private kick() {
    if (this.scheduled || this.paused || !this.next()) return;
    this.scheduled = true;
    this.schedule((timeLeft) => {
      this.scheduled = false;
      if (this.paused) return;
      this.step(timeLeft);
      this.emit();
      this.kick();
    });
  }

  private emit() {
    this.onChange(this.snapshot());
  }
}
