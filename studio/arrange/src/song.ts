import * as strudel from '@strudel/core';
import { parseForm, sectionAt, wordsOf, type Form, type FormOptions } from './form';
import type { Core, Hap, Pattern } from './types';

const core = strudel as unknown as Core;

let current: Form | null = null;
let previous: Form | null = null;
let seen = false;
const requested = new Set<string>();

export const getForm = () => current;

/**
 * Sets the song's sections, in cycles. The form loops unless `{ loop: false }`.
 * @example
 * form("intro:8 build:8 drop:16 break:8 drop:16 outro:8")
 */
export function form(sections: unknown, options?: FormOptions) {
  current = parseForm(sections, options);
  seen = true;
}

// Called around each evaluation, so a removed form() stops applying and a failed one rolls back.
export const formHooks = {
  beforeEval() {
    previous = current;
    seen = false;
    requested.clear();
  },
  afterEval() {
    if (!seen) current = null;
    const unknown = [...requested].filter((name) => !current?.names.has(name));
    if (unknown.length && current) core.logger(`[arrange] no section named ${unknown.join(', ')}`, 'warning');
    else if (requested.size && !current) core.logger('[arrange] .during() and .at() need form("...")', 'warning');
  },
  onEvalError() {
    current = previous;
  },
};

const onsetOf = (hap: Hap) => (hap.whole ?? hap.part).begin.valueOf();

function namesOf(input: unknown) {
  const names = new Set(wordsOf(input));
  names.forEach((name) => requested.add(name));
  return names;
}

// Without a form everything plays, so code still sounds while it is being written.
function inside(names: Set<string>, keep: boolean) {
  return (hap: Hap) => {
    if (!current) return keep;
    const name = sectionAt(current, onsetOf(hap));
    return (name !== null && names.has(name)) === keep;
  };
}

const raw = (arg: unknown) => (arg as Pattern)?.__pure ?? arg;

/**
 * Plays the pattern only in the named sections of the form.
 * @example
 * $bass: note("c2 eb2").s("sawtooth").during("build drop")
 */
export function during(names: unknown, pat: Pattern) {
  return pat.filterHaps(inside(namesOf(names), true));
}

/**
 * Changes the pattern only in the named sections.
 * @example
 * $chords: chord("<Cm7 Ab^7>").voicing().at("break", x => x.lpf(400))
 */
export function at(names: unknown, fn: unknown, pat: Pattern) {
  const set = namesOf(names);
  const change = raw(fn) as (pat: Pattern) => Pattern;
  if (typeof change !== 'function') throw new Error('.at(sections, fn): fn should be a function like x => x.lpf(400)');
  return core.stack(pat.filterHaps(inside(set, false)), change(pat).filterHaps(inside(set, true)));
}

/** 1 for each cycle inside the named sections, else 0: stands in for a 0/1 section pattern. */
export function inSections(names: unknown) {
  const set = namesOf(names);
  return {
    queryArc(begin: number, end: number) {
      const values = [];
      for (let cycle = Math.floor(begin); cycle < end; cycle++) {
        const name = current && sectionAt(current, cycle);
        values.push({ value: name && set.has(name) ? 1 : 0 });
      }
      return values;
    },
  };
}

core.register('during', during, false);
core.register('at', at, false);
