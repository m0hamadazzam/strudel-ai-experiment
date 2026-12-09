import { register } from '@strudel/core';
import { inSections, isSectionList } from '@studio/arrange';
import { cached, isOn, nextRise, type Queryable } from './lookahead';

type Value = Record<string, unknown>;
type Pattern = Queryable & { withHap(fn: (hap: BuildHap) => BuildHap): Pattern };
type BuildHap = {
  value: unknown;
  whole?: { begin: { valueOf(): number } } | null;
  withValue(fn: (v: unknown) => unknown): BuildHap;
};

const LOW = 300;
const HIGH = 12000;
const onCached = cached(isOn);

// 0 when the build-up starts, `cycles` before a section, rising to almost 1 right before it.
export function buildProgress(sections: Queryable, time: number, cycles: number) {
  const rise = nextRise(sections, time, cycles, onCached);
  return rise === null ? null : 1 - (rise - time) / cycles;
}

function build(value: Value, progress: number): Value {
  const sweep = LOW * Math.pow(HIGH / LOW, progress);
  const cutoff = typeof value.cutoff === 'number' ? Math.min(value.cutoff, sweep) : sweep;
  const gain = (typeof value.gain === 'number' ? value.gain : 1) * (0.55 + 0.45 * progress);
  return { ...value, cutoff, gain, resonance: value.resonance ?? 6 * progress };
}

// Takes section names ("drop") or a 0/1 pattern ("<0!4 1!12>").
export function autobuildWith(cycles: number, target: Queryable, pat: Pattern) {
  const sections = isSectionList(target) ? inSections(target) : target;
  return pat.withHap((hap) => {
    const progress = hap.whole && buildProgress(sections, hap.whole.begin.valueOf(), cycles);
    if (progress === null || progress === undefined || typeof hap.value !== 'object') return hap;
    return hap.withValue((value) => build(value as Value, progress));
  });
}

register('autobuild', (sections: Queryable, pat: Pattern) => autobuildWith(4, sections, pat), false);
register(
  'autobuildBy',
  (cycles: { __pure?: number }, sections: Queryable, pat: Pattern) =>
    autobuildWith(Number(cycles.__pure ?? 4), sections, pat),
  false,
);
