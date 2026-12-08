import { checkStrudelCode } from '../checkStrudelCode';

/**
 * Names the REPL adds to the scope only when code is first evaluated
 * (packages/core/repl.mjs, injectPatternMethods). Before the user presses
 * play they are missing from globalThis, so without these `setcpm(...)` would
 * be flagged as unknown.
 */
const REPL_INJECTED = ['all', 'each', 'hush', 'cpm', 'setCps', 'setcps', 'setCpm', 'setcpm'];

const replScope = () => {
  const scope = Object.create(globalThis);
  for (const name of REPL_INJECTED) if (!(name in globalThis)) scope[name] = () => {};
  return scope;
};

/**
 * Checks Strudel code without running it: real JavaScript and mini-notation
 * parsers, plus function and sound names against the live runtime.
 *
 * Unknown sounds are warnings, not errors: sound banks load in the background,
 * and code can load its own with samples(...), so "not loaded right now" does
 * not mean "wrong". The agent is told to verify them with list_sounds.
 *
 * @param {string} code
 * @returns {{ ok: boolean, errors: object[], warnings: object[], soundsLoaded: boolean, scopeLoaded: boolean }}
 */
export function checkCode(code) {
  if (!code.trim()) return { ok: true, errors: [], warnings: [], soundsLoaded: true, scopeLoaded: true };
  const result = checkStrudelCode(code, { scope: replScope() });
  const errors = result.errors.filter((e) => e.kind !== 'unknown-sound');
  const warnings = result.errors.filter((e) => e.kind === 'unknown-sound');
  return { ...result, ok: errors.length === 0, errors, warnings };
}
