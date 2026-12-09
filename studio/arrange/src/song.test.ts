import * as core from '@strudel/core';
import { mini } from '@strudel/mini';
import { beforeEach, describe, expect, it } from 'vitest';
import { parseForm, sectionAt } from './form';
import { form, formHooks, getForm, inSections } from './song';

const onsets = (pat: { queryArc(a: number, b: number): any[] }, from: number, to: number) =>
  pat
    .queryArc(from, to)
    .filter((hap) => hap.hasOnset())
    .map((hap) => hap.whole.begin.valueOf());

const evaluate = (code: () => void) => {
  formHooks.beforeEval();
  code();
  formHooks.afterEval();
};

beforeEach(() => evaluate(() => form('intro:2 drop:4 outro:2')));

describe('parseForm', () => {
  it('reads names and lengths in cycles', () => {
    const parsed = parseForm(mini('intro:8 build:8 drop:16'));
    expect(parsed.sections).toEqual([
      { name: 'intro', start: 0, end: 8 },
      { name: 'build', start: 8, end: 16 },
      { name: 'drop', start: 16, end: 32 },
    ]);
    expect(parsed.length).toBe(32);
  });

  it('rejects a section without a length', () => {
    expect(() => parseForm('intro:8 drop')).toThrow(/"drop"/);
    expect(() => parseForm('')).toThrow(/at least one/);
  });

  it('finds the section at any time, looping or not', () => {
    const looping = parseForm('a:2 b:1');
    expect([0, 1.5, 2, 3, 5.5, -1].map((t) => sectionAt(looping, t))).toEqual(['a', 'a', 'b', 'a', 'b', 'b']);
    const once = parseForm('a:2 b:1', { loop: false });
    expect([2.5, 3, -1].map((t) => sectionAt(once, t))).toEqual(['b', null, null]);
  });
});

describe('during', () => {
  it('plays only in the named sections, by note onset', () => {
    const pat = core.s(mini('hh')).during('drop');
    expect(onsets(pat, 0, 8)).toEqual([2, 3, 4, 5]);
    expect(onsets(core.s(mini('hh')).during(mini('intro outro')), 0, 8)).toEqual([0, 1, 6, 7]);
  });

  it('stops at the end of a form that does not loop', () => {
    evaluate(() => form('intro:2 drop:2', { loop: false }));
    expect(onsets(core.s(mini('hh')).during('drop'), 0, 8)).toEqual([2, 3]);
  });

  it('plays everything when there is no form', () => {
    evaluate(() => {});
    expect(getForm()).toBeNull();
    expect(onsets(core.s(mini('hh')).during('drop'), 0, 4)).toEqual([0, 1, 2, 3]);
  });
});

describe('at', () => {
  it('changes the pattern only inside the named sections', () => {
    const pat = core.s(mini('hh')).at('drop', (x: any) => x.lpf(400));
    const cutoffs = pat
      .queryArc(0, 8)
      .sort((a: any, b: any) => a.whole.begin - b.whole.begin)
      .map((hap: any) => hap.value.cutoff ?? null);
    expect(cutoffs).toEqual([null, null, 400, 400, 400, 400, null, null]);
  });
});

describe('form hooks', () => {
  it('keeps the old form when an evaluation fails', () => {
    formHooks.beforeEval();
    form('a:1');
    formHooks.onEvalError();
    expect(getForm()?.length).toBe(8);
  });

  it('marks cycles inside sections as 1 for lookahead tools', () => {
    expect(
      inSections('drop')
        .queryArc(0, 8)
        .map((hap) => hap.value),
    ).toEqual([0, 0, 1, 1, 1, 1, 0, 0]);
  });
});
