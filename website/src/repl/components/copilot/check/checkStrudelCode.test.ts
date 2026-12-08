import { describe, expect, it } from 'vitest';
import * as core from '@strudel/core';
import * as mini from '@strudel/mini';
import * as tonal from '@strudel/tonal';
import { checkStrudelCode, type CheckResult } from './checkStrudelCode';

// A real Strudel scope, like the REPL builds with evalScope (core + mini + tonal is enough here).
// setcps is added by the running REPL (packages/core/repl.mjs), so stub it here.
const scope = { ...core, ...mini, ...tonal, setcps: () => {} };
Object.setPrototypeOf(scope, globalThis);
const sounds = { bd: {}, sd: {}, hh: {}, oh: {}, sawtooth: {}, piano: {}, rolandtr909_cp: {} };
const check = (code: unknown, options: { sounds?: Record<string, unknown>; scope?: object } = {}) =>
  checkStrudelCode(code, { scope, sounds, ...options });
const kinds = (result: CheckResult) => result.errors.map((e) => e.kind);

describe('checkStrudelCode', () => {
  it('accepts valid Strudel code', () => {
    const result = check(`setcps(0.5)
$: s("bd sd [hh hh] <oh bd:3>").fast(2).gain(0.8)
$: note("c3 e3 g3").s("sawtooth").lpf(sine.range(400, 2000).slow(4))
$: n("0 2 4").scale("C:minor").s("piano").room(0.3)`);
    expect(result).toEqual({ ok: true, errors: [], soundsLoaded: true, scopeLoaded: true });
  });

  it('reports JavaScript syntax errors with line and column', () => {
    const result = check(`s("bd sd")\n  .fast(2`);
    expect(kinds(result)).toEqual(['syntax']);
    expect(result.errors[0]).toMatchObject({ line: 2, column: 9 });
    expect(result.errors[0].message).not.toMatch(/\(\d+:\d+\)$/);
  });

  it('reports broken mini-notation at its place in the code', () => {
    const result = check(`s("bd sd")\nnote("c3 [e3 g3")`);
    expect(kinds(result)).toEqual(['mini']);
    expect(result.errors[0].line).toBe(2);
    expect(result.errors[0].message).toContain('c3 [e3 g3');
  });

  it('checks backtick strings as mini-notation too', () => {
    expect(kinds(check('s(`bd [sd`)'))).toEqual(['mini']);
  });

  it('does not treat single-quoted strings as mini-notation', () => {
    expect(check(`s("bd").color('[not mini')`).ok).toBe(true);
  });

  it('does not flag forbidden words inside strings', () => {
    expect(check(`s("bd").color('import require process')`).ok).toBe(true);
  });

  it('flags Node-only code', () => {
    const result = check(`const fs = require('fs')\nprocess.exit()\nimport('x')`);
    expect(result.errors.filter((e) => e.kind === 'forbidden').map((e) => e.name)).toEqual([
      'require',
      'process',
      'import',
    ]);
  });

  it('allows object keys named like forbidden words', () => {
    expect(check(`const o = { module: 1 }; o.process; s("bd")`).ok).toBe(true);
  });

  it('flags unknown functions and pattern methods', () => {
    const result = check(`s("bd").fastt(2).gain(0.5)\nmakeBeat()`);
    expect(result.errors).toEqual([
      expect.objectContaining({ kind: 'unknown-function', name: 'fastt', line: 1 }),
      expect.objectContaining({ kind: 'unknown-function', name: 'makeBeat', line: 2 }),
    ]);
  });

  it('knows functions and parameters the code declares itself', () => {
    const code = `const beat = (p) => p.fast(2)
function fill(x) { return x }
$: beat(s("bd")).every(4, fill)`;
    expect(check(code).ok).toBe(true);
  });

  it('allows built-in JavaScript methods', () => {
    expect(check(`const xs = [1, 2].map((x) => x * 2).join(' ')\nMath.floor(1.5)\ns("bd")`).ok).toBe(true);
  });

  it('flags sounds that are not loaded', () => {
    const result = check(`s("bd snare:2 ~ hh")`);
    expect(result.errors).toEqual([
      expect.objectContaining({ kind: 'unknown-sound', name: 'snare', line: 1, column: 6 }),
    ]);
  });

  it('checks sounds in .s() and sound() and ignores case', () => {
    expect(check(`note("c3").s("Sawtooth")`).ok).toBe(true);
    expect(kinds(check(`note("c3").sound("tuba")`))).toEqual(['unknown-sound']);
  });

  it('resolves sounds through .bank()', () => {
    expect(check(`s("cp").bank("RolandTR909")`).ok).toBe(true);
    expect(kinds(check(`s("cp")`))).toEqual(['unknown-sound']);
  });

  it('skips the sound check when no sounds are loaded', () => {
    const result = check(`s("anything")`, { sounds: {} });
    expect(result).toMatchObject({ ok: true, soundsLoaded: false });
  });

  it('skips the method check when Strudel is not in scope', () => {
    const result = checkStrudelCode(`s("bd").fastt(2)`, { scope: { s: () => {} }, sounds });
    expect(result).toMatchObject({ ok: true, scopeLoaded: false });
  });

  it('returns a syntax error for non-string input', () => {
    expect(kinds(check(undefined))).toEqual(['syntax']);
  });
});
