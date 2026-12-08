import { freqToMidi, noteToMidi } from '@strudel/core';
import type { Cell, Haps, QueryablePattern } from './types';

// Any of these in a block's code means its output can change from what one query shows.
const RANDOM =
  /\b(rand|irand|perlin|berlin|brand|brandBy|degrade|degradeBy|undegradeBy|sometimes\w*|often|rarely|almostNever|almostAlways|someCycles\w*|choose\w*|wchoose\w*|shuffle|scramble|randcat|wrandcat)\b|"[^"]*[?|][^"]*"/;
const OTHER_SEED = { randSeed: 0.5137 };

export const usesRandomness = (code: string) => RANDOM.test(code);

const empty = (): Cell => ({ count: 0, low: null, high: null, energy: 0, maybe: false });

function pitchOf(value: Record<string, unknown>): number | null {
  const { note, freq } = value;
  if (typeof note === 'number') return note;
  if (typeof note === 'string') {
    try {
      return noteToMidi(note);
    } catch {
      return null;
    }
  }
  return typeof freq === 'number' ? freqToMidi(freq) : null;
}

const numberOr = (value: unknown, fallback: number) => (typeof value === 'number' ? value : fallback);

function add(cell: Cell, value: Record<string, unknown>) {
  const pitch = pitchOf(value);
  cell.count++;
  cell.energy += numberOr(value.gain, 1) * numberOr(value.velocity, 1);
  if (pitch === null || !Number.isFinite(pitch)) return;
  cell.low = Math.min(cell.low ?? pitch, pitch);
  cell.high = Math.max(cell.high ?? pitch, pitch);
}

function bucket(haps: Haps, from: number, to: number): Cell[] {
  const cells = Array.from({ length: to - from }, empty);
  for (const hap of haps) {
    if (!hap.whole || !hap.hasOnset()) continue;
    const cell = cells[Math.floor(hap.whole.begin.valueOf()) - from];
    if (cell) add(cell, (typeof hap.value === 'object' && hap.value ? hap.value : {}) as Record<string, unknown>);
  }
  return cells;
}

const same = (a: Cell, b: Cell) => a.count === b.count && a.low === b.low && a.high === b.high;

/** Cells for cycles [from, to), checked against a second random seed when the code is random. */
export function analyzeCycles(pattern: QueryablePattern, from: number, to: number, random = false): Cell[] {
  const cells = bucket(pattern.queryArc(from, to), from, to);
  if (random) {
    const other = bucket(pattern.queryArc(from, to, OTHER_SEED), from, to);
    cells.forEach((cell, i) => (cell.maybe = !same(cell, other[i])));
  }
  return cells;
}
