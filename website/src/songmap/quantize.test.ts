import * as core from '@strudel/core';
import { mini } from '@strudel/mini';
import { describe, expect, it } from 'vitest';
import { createQuantizer, landsAt, nextBoundary, quantizeCycles, type Splicable } from './quantize';

type Queryable = Splicable & { queryArc(a: number, b: number): Array<{ value: { s: string } }> };
const sound = (pattern: Splicable, cycle: number) => (pattern as Queryable).queryArc(cycle, cycle + 1)[0].value.s;

describe('phrase-quantized edits', () => {
  const clock = { started: true, cps: 0.5, now: () => 5.3 };

  it('finds the next phrase boundary with room for the scheduler', () => {
    expect(nextBoundary(5.3, 0.5, 4)).toBe(8);
    expect(nextBoundary(7.95, 0.5, 4)).toBe(12);
    expect(nextBoundary(5.3, 0.5, 8)).toBe(8);
  });

  it('keeps the old pattern until the boundary, then plays the new one', () => {
    quantizeCycles.set(4);
    const quantize = createQuantizer(() => clock);
    quantize(core.s(mini('bd')));
    const spliced = quantize(core.s(mini('hh')));
    expect([sound(spliced, 6), sound(spliced, 7), sound(spliced, 8)]).toEqual(['bd', 'bd', 'hh']);
    expect(landsAt.get()).toBe(8);
  });

  it('replaces a change that has not landed yet instead of stacking it', () => {
    quantizeCycles.set(4);
    const quantize = createQuantizer(() => clock);
    quantize(core.s(mini('bd')));
    quantize(core.s(mini('hh')));
    const spliced = quantize(core.s(mini('cp')));
    expect([sound(spliced, 7), sound(spliced, 8)]).toEqual(['bd', 'cp']);
  });

  it('plays changes right away when off or stopped', () => {
    quantizeCycles.set(0);
    const quantize = createQuantizer(() => clock);
    quantize(core.s(mini('bd')));
    expect(sound(quantize(core.s(mini('hh'))), 6)).toBe('hh');
    quantizeCycles.set(4);
    const stopped = createQuantizer(() => ({ ...clock, started: false }));
    stopped(core.s(mini('bd')));
    expect(sound(stopped(core.s(mini('hh'))), 6)).toBe('hh');
  });
});
