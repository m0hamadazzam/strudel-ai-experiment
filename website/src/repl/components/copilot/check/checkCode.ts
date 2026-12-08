import { checkStrudelCode } from './checkStrudelCode';
import type { Scope } from './types';

// The REPL adds these to the scope only on first evaluation (packages/core/repl.mjs).
const REPL_INJECTED = ['all', 'each', 'hush', 'cpm', 'setCps', 'setcps', 'setCpm', 'setcpm'];

function replScope(): Scope {
  const scope = Object.create(globalThis);
  for (const name of REPL_INJECTED) if (!(name in globalThis)) scope[name] = () => {};
  return scope;
}

// Unknown sounds are warnings: banks load in the background and code can load its own with samples(...).
export function checkCode(code: string) {
  if (!code.trim()) return { ok: true, errors: [], warnings: [], soundsLoaded: true, scopeLoaded: true };
  const result = checkStrudelCode(code, { scope: replScope() });
  const errors = result.errors.filter((e) => e.kind !== 'unknown-sound');
  const warnings = result.errors.filter((e) => e.kind === 'unknown-sound');
  return { ...result, ok: errors.length === 0, errors, warnings };
}
