import { getLeaves } from '@strudel/mini';
// The raw parser behind mini2ast, used directly so parse errors keep their exact location.
import { parse as parseMini } from '@strudel/mini/krill-parser.js';
import { transpiler } from '@strudel/transpiler';
import { parse } from 'acorn';
import type { Node, Program } from 'estree';
import { collectDeclaredNames, indexTree, type MiniString } from './ast';
import { errorLocation, errorMessage, lineColumnAt, truncate } from './location';
import { readSoundMap } from './names';
import { checkNames, checkSounds } from './rules';
import type { CheckError, CheckResult, MiniLeaf, Scope, Sounds } from './types';

export type { CheckError, CheckResult } from './types';

// Same parser options as packages/transpiler/transpiler.mjs, so both accept the same code.
const ACORN_OPTIONS = { ecmaVersion: 2022, allowAwaitOutsideFunction: true, locations: true } as const;

function parseMiniStrings(code: string, miniStrings: MiniString[]) {
  const errors: CheckError[] = [];
  const asts = new Map<Node, MiniLeaf[]>();
  for (const { node, value } of miniStrings) {
    const quoted = `"${value}"`;
    try {
      parseMini(quoted);
      asts.set(node, getLeaves(quoted));
    } catch (err) {
      const offset =
        node.start + ((err as { location?: { start?: { offset?: number } } }).location?.start?.offset ?? 0);
      const message = `Mini-notation error in "${truncate(value)}": ${(err as Error).message}`;
      errors.push({ kind: 'mini', message, ...lineColumnAt(code, offset) });
    }
  }
  return { errors, asts };
}

function transpileErrors(code: string): CheckError[] {
  try {
    transpiler(code, { wrapAsync: true, addReturn: true, emitMiniLocations: true, emitWidgets: false });
    return [];
  } catch (err) {
    return [{ kind: 'syntax', message: errorMessage(err), ...errorLocation(err) }];
  }
}

function collectRuleErrors(code: string, ast: Program, scope: Scope, sounds: Sounds | undefined, scopeLoaded: boolean) {
  const { parents, miniStrings } = indexTree(ast);
  const mini = parseMiniStrings(code, miniStrings);
  if (mini.errors.length) return mini.errors;

  const errors: CheckError[] = [];
  const seen = new Set<string>();
  const report = (error: CheckError) => {
    const key = `${error.kind}:${error.name}`;
    if (seen.has(key)) return;
    seen.add(key);
    errors.push(error);
  };
  checkNames(ast, parents, { scope, declared: collectDeclaredNames(ast), scopeLoaded }, report);
  if (sounds) checkSounds(code, ast, parents, mini.asts, sounds, report);
  return errors;
}

// Checks code with the real Strudel parsers and the live scope; never runs it.
export function checkStrudelCode(code: unknown, options: { scope?: Scope; sounds?: Sounds } = {}): CheckResult {
  const scope = options.scope ?? (globalThis as unknown as Scope);
  const sounds = options.sounds ?? readSoundMap(scope);
  const soundsLoaded = !!sounds && Object.keys(sounds).length > 0;
  const scopeLoaded = typeof scope.Pattern === 'function';
  const result = (errors: CheckError[]) => ({ ok: errors.length === 0, errors, soundsLoaded, scopeLoaded });

  if (typeof code !== 'string') return result([{ kind: 'syntax', message: 'Code must be a string.' }]);

  let ast: Program;
  try {
    ast = parse(code, ACORN_OPTIONS) as unknown as Program;
  } catch (err) {
    return result([{ kind: 'syntax', message: errorMessage(err), ...errorLocation(err) }]);
  }

  const errors = collectRuleErrors(code, ast, scope, soundsLoaded ? sounds : undefined, scopeLoaded);
  return result(errors.length ? errors : transpileErrors(code));
}
