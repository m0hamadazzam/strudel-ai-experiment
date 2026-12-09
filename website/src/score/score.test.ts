import * as core from '@strudel/core';
import { mini } from '@strudel/mini';
import { form, formHooks } from '@studio/arrange';
import { describe, expect, it } from 'vitest';
import { buildProgress } from './autobuild';
import { nextRise } from './lookahead';

const sections = mini('<0!4 1!4>');
const at = (pattern: { queryArc: (a: number, b: number) => any[] }, time: number) =>
  pattern.queryArc(time, time + 0.01).find((hap: { hasOnset(): boolean }) => hap.hasOnset())!.value;

describe('lookahead', () => {
  it('finds the next section start within the horizon', () => {
    expect(nextRise(sections, 0, 4)).toBe(4);
    expect(nextRise(sections, 5, 4)).toBe(null);
    expect(nextRise(sections, 9.5, 4)).toBe(12);
  });
});

describe('autobuild', () => {
  it('rises over the cycles before each section', () => {
    expect(buildProgress(sections, 0, 4)).toBe(0);
    expect(buildProgress(sections, 3.75, 4)).toBeCloseTo(0.9375);
    expect(buildProgress(sections, 5, 4)).toBe(null);
  });

  it('opens the filter and the gain towards the drop and leaves the rest alone', () => {
    const pat = core.s(mini('hh*4')).autobuild(sections);
    const early = at(pat, 0);
    const late = at(pat, 3.75);
    expect(late.cutoff).toBeGreaterThan(early.cutoff * 10);
    expect(late.gain).toBeGreaterThan(early.gain);
    expect(at(pat, 5)).toEqual({ s: 'hh' });
    expect(pat.queryArc(0, 8).length).toBe(32);
  });

  it('keeps a lower cutoff the user already set', () => {
    const pat = core.s(mini('hh')).lpf(500).autobuildBy(8, mini('<0!8 1!8>'));
    expect(at(pat, 7).cutoff).toBe(500);
  });

  it('builds towards named sections of the form', () => {
    formHooks.beforeEval();
    form('intro:4 drop:4');
    formHooks.afterEval();
    const pat = core.s(mini('hh')).autobuild('drop');
    expect(at(pat, 3).cutoff).toBeGreaterThan(at(pat, 0).cutoff);
    expect(at(pat, 5)).toEqual({ s: 'hh' });
    formHooks.beforeEval();
    formHooks.afterEval();
  });
});
