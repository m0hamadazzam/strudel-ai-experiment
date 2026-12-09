import type { Form } from '@studio/arrange';
import { analyzeCycles, emptyCell } from './analyze';
import type { Cell, Layer, LayerSource, SongMapSnapshot, Warning } from './types';
import { findWarnings } from './warnings';

const CHUNK = 4;

type Schedule = (work: (timeLeft: () => number) => void) => void;

// Idle-time slices of at most 6 ms, so mapping never delays Strudel's clock.
const idleSchedule: Schedule = (work) => {
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback((deadline) => work(() => Math.min(deadline.timeRemaining(), 6)), { timeout: 200 });
  } else {
    setTimeout(() => {
      const end = performance.now() + 6;
      work(() => end - performance.now());
    }, 0);
  }
};

export class SongMapper {
  private cache = new Map<string, Array<Cell | undefined>>();
  private sources: LayerSource[] = [];
  private masks = new Map<string, boolean[]>();
  private length = 0;
  private form: Form | null = null;
  private scheduled = false;
  private paused = false;

  constructor(
    private onChange: (snapshot: SongMapSnapshot) => void,
    private schedule: Schedule = idleSchedule,
  ) {}

  update(sources: LayerSource[], length: number, masks = new Map<string, boolean[]>(), form: Form | null = null) {
    const keep = new Set(sources.map((source) => source.key));
    for (const key of this.cache.keys()) if (!keep.has(key)) this.cache.delete(key);
    for (const { key } of sources) if (!this.cache.has(key)) this.cache.set(key, []);
    this.sources = sources;
    this.masks = masks;
    this.length = length;
    this.form = form;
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
    return { layers, length: this.length, done, total: this.length * layers.length, warnings, form: this.form };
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
        for (let cycle = from; cycle < to; cycle++) cells[cycle] = emptyCell(true);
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
