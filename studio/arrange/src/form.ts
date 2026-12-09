import type { Hap, Pattern } from './types';

export type Section = { name: string; start: number; end: number };
export type Form = { sections: Section[]; length: number; loop: boolean; names: Set<string> };
export type FormOptions = { loop?: boolean };

const NAME = /^[A-Za-z][\w-]*$/;

function isPattern(input: unknown): input is Pattern {
  return typeof (input as Pattern)?.queryArc === 'function';
}

// Plain values of a pattern's first cycle, in time order; a form is one flat list.
export function firstCycleValues(input: unknown): unknown[] {
  if (!isPattern(input)) return [input];
  if (input.__pure !== undefined) return [input.__pure];
  return input
    .queryArc(0, 1)
    .filter((hap: Hap) => hap.hasOnset())
    .sort((a, b) => a.whole!.begin.valueOf() - b.whole!.begin.valueOf())
    .map((hap) => hap.value);
}

// Splits each value into words, so 'drop build' and "drop build" both give two names.
export function wordsOf(input: unknown): string[] {
  return firstCycleValues(input).flatMap((value) =>
    Array.isArray(value) ? [value.join(':')] : String(value).trim().split(/\s+/),
  );
}

function readSection(word: string): [string, number] {
  const [name, length] = word.split(':');
  const cycles = Number(length);
  if (!NAME.test(name ?? '') || !(cycles > 0)) {
    throw new Error(`form(): "${word}" should be a name and a length in cycles, like "drop:16"`);
  }
  return [name, cycles];
}

export function parseForm(input: unknown, options: FormOptions = {}): Form {
  const words = wordsOf(input).filter(Boolean);
  if (!words.length) throw new Error('form(): give at least one section, like "intro:8 drop:16"');
  const sections: Section[] = [];
  let start = 0;
  for (const [name, cycles] of words.map(readSection)) {
    sections.push({ name, start, end: start + cycles });
    start += cycles;
  }
  return { sections, length: start, loop: options.loop ?? true, names: new Set(sections.map((s) => s.name)) };
}

export function sectionIndexAt(form: Form, time: number): number {
  const t = form.loop ? ((time % form.length) + form.length) % form.length : time;
  if (t < 0 || t >= form.length) return -1;
  const { sections } = form;
  let low = 0;
  let high = sections.length - 1;
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    if (sections[mid].start <= t) low = mid;
    else high = mid - 1;
  }
  return low;
}

export function sectionAt(form: Form, time: number): string | null {
  const index = sectionIndexAt(form, time);
  return index < 0 ? null : form.sections[index].name;
}

const MASK_WORDS = new Set(['x', 't', 'f', 'true', 'false']);

// True for "drop build", false for a 0/1 pattern such as "<0!4 1!12>".
export function isSectionList(input: unknown) {
  const values = firstCycleValues(input);
  return (
    values.length > 0 &&
    values.every(
      (value) => typeof value === 'string' && value.split(/\s+/).every((w) => NAME.test(w) && !MASK_WORDS.has(w)),
    )
  );
}
