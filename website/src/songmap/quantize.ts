import { persistentAtom } from '@nanostores/persistent';
import { stack } from '@strudel/core';
import { atom } from 'nanostores';

type Hap = { whole?: { begin: { valueOf(): number } } | null; part: { begin: { valueOf(): number } } };
export type Splicable = { filterHaps(test: (hap: Hap) => boolean): Splicable };
type Clock = { started: boolean; cps: number; now(): number };

const json = { encode: JSON.stringify, decode: JSON.parse };

/** 0 plays changes right away; 4 or 8 holds them until the next phrase. */
export const quantizeCycles = persistentAtom<number>('strudel-quantize', 0, json);
export const landsAt = atom<number | null>(null);

const begin = (hap: Hap) => (hap.whole ?? hap.part).begin.valueOf();

export function splice(before: Splicable, after: Splicable, at: number): Splicable {
  return stack(
    before.filterHaps((hap) => begin(hap) < at),
    after.filterHaps((hap) => begin(hap) >= at),
  );
}

// Strudel schedules about 0.15 s ahead, so a boundary closer than that is already too late.
export const nextBoundary = (now: number, cps: number, every: number) => Math.ceil((now + 0.2 * cps) / every) * every;

/** An editPattern hook for Strudel's repl that lets an evaluated change wait for the next phrase. */
export function createQuantizer(clock: () => Clock | undefined) {
  let current: Splicable | null = null;
  let waiting: { before: Splicable; at: number } | null = null;
  return (next: Splicable) => {
    const scheduler = clock();
    const every = quantizeCycles.get();
    const previous = current;
    current = next;
    if (!scheduler?.started || !every || !previous) {
      waiting = null;
      landsAt.set(null);
      return next;
    }
    const now = scheduler.now();
    const before = waiting && now < waiting.at ? waiting.before : previous;
    waiting = { before, at: nextBoundary(now, scheduler.cps, every) };
    landsAt.set(waiting.at);
    return splice(before, next, waiting.at);
  };
}
