/*
checkStrudelCode.js - check AI-written Strudel code with the real Strudel parsers before it reaches the editor.

It is pure: code in, structured errors out. No network calls, no editor access.
It reads the live Strudel scope (globalThis after evalScope) and the loaded sound map,
both of which can be injected for tests.
*/

import { parse } from 'acorn';
import { walk } from 'estree-walker';
import { getLeaves } from '@strudel/mini';
// The raw peggy parser behind mini2ast; used directly so parse errors keep their exact location.
import { parse as parseMini } from '@strudel/mini/krill-parser.js';
import { transpiler } from '@strudel/transpiler';

/**
 * @typedef {'syntax' | 'mini' | 'forbidden' | 'unknown-function' | 'unknown-sound'} CheckErrorKind
 *
 * @typedef {object} CheckError
 * @property {CheckErrorKind} kind
 * @property {string} message  Short, human readable. Safe to show to a model or a person.
 * @property {number} [line]   1-based line in `code`.
 * @property {number} [column] 0-based column in `code` (same as acorn).
 * @property {string} [name]   The offending name, for unknown-function, unknown-sound and forbidden.
 *
 * @typedef {object} CheckResult
 * @property {boolean} ok
 * @property {CheckError[]} errors
 * @property {boolean} soundsLoaded  false when no sound map was available, so sounds were not checked.
 * @property {boolean} scopeLoaded   false when Strudel's Pattern class was not in scope, so method names were not checked.
 */

// Same parser options as packages/transpiler/transpiler.mjs, so both accept the same code.
const ACORN_OPTIONS = { ecmaVersion: 2022, allowAwaitOutsideFunction: true, locations: true };

// Things that only make sense in Node or a bundler, never in the REPL.
const FORBIDDEN_IDENTIFIERS = new Set(['require', 'process', '__dirname', '__filename', 'module', 'exports']);

// Built-in prototypes a method call may legitimately land on (arrays, strings, numbers, promises).
const BUILTIN_PROTOTYPES = [Array.prototype, String.prototype, Number.prototype, Promise.prototype, Object.prototype];

const SOUND_FUNCTIONS = new Set(['s', 'sound']);
// Mini-notation atoms that are not sound names.
const NON_SOUND_ATOMS = new Set(['~', '-', '_']);

/**
 * Check a piece of Strudel code.
 *
 * @param {string} code
 * @param {object} [options]
 * @param {object} [options.scope=globalThis]  Live Strudel scope (functions and the Pattern class).
 * @param {Record<string, unknown>} [options.sounds]  Loaded sounds, keyed by lower-case name.
 *   Defaults to `scope.soundMap.get()` when the sound map is in scope.
 * @returns {CheckResult}
 */
export function checkStrudelCode(code, options = {}) {
  const scope = options.scope ?? globalThis;
  const sounds = options.sounds ?? readSoundMap(scope);
  const Pattern = scope.Pattern;
  const soundsLoaded = !!sounds && Object.keys(sounds).length > 0;
  const scopeLoaded = typeof Pattern === 'function';
  const result = (errors) => ({ ok: errors.length === 0, errors, soundsLoaded, scopeLoaded });

  if (typeof code !== 'string') {
    return result([{ kind: 'syntax', message: 'Code must be a string.' }]);
  }

  // 1. JavaScript syntax, with the same parser the REPL uses.
  let ast;
  try {
    ast = parse(code, ACORN_OPTIONS);
  } catch (err) {
    return result([
      {
        kind: 'syntax',
        message: stripAcornLocation(err.message),
        line: err.loc?.line,
        column: err.loc?.column,
      },
    ]);
  }

  const parents = new Map();
  const miniStrings = [];
  const declared = collectDeclaredNames(ast);
  const errors = [];

  walk(ast, {
    enter(node, parent) {
      parents.set(node, parent);
      const mini = asMiniString(node, parent);
      if (mini) {
        miniStrings.push(mini);
      }
    },
  });

  // 2. Mini-notation, with the real krill parser. Stop here on failure: later checks read the mini AST.
  const miniAsts = new Map();
  for (const mini of miniStrings) {
    const quoted = `"${mini.value}"`;
    try {
      parseMini(quoted);
    } catch (err) {
      const offset = mini.node.start + (err.location?.start?.offset ?? 0);
      errors.push({
        kind: 'mini',
        message: `Mini-notation error in "${truncate(mini.value)}": ${err.message}`,
        ...lineColumnAt(code, offset),
      });
      continue;
    }
    miniAsts.set(mini.node, getLeaves(quoted));
  }
  if (errors.length) {
    return result(errors);
  }

  // 3. Forbidden Node-only code, and unknown function or method names.
  const reported = new Set();
  const report = (error) => {
    const key = `${error.kind}:${error.name}`;
    if (!reported.has(key)) {
      reported.add(key);
      errors.push(error);
    }
  };

  walk(ast, {
    enter(node) {
      if (node.type === 'ImportExpression' || node.type === 'ImportDeclaration') {
        report({
          kind: 'forbidden',
          name: 'import',
          message: 'import is not available in Strudel code.',
          ...loc(node),
        });
        return;
      }
      if (node.type === 'Identifier' && FORBIDDEN_IDENTIFIERS.has(node.name) && !declared.has(node.name)) {
        const parent = parents.get(node);
        const isPropertyKey =
          (parent?.type === 'MemberExpression' && parent.property === node && !parent.computed) ||
          (parent?.type === 'Property' && parent.key === node && !parent.computed);
        if (!isPropertyKey) {
          report({
            kind: 'forbidden',
            name: node.name,
            message: `${node.name} is Node.js only and is not available in Strudel code.`,
            ...loc(node),
          });
        }
        return;
      }
      if (node.type !== 'CallExpression' && node.type !== 'NewExpression') {
        return;
      }
      const { callee } = node;
      if (callee.type === 'Identifier') {
        const { name } = callee;
        if (FORBIDDEN_IDENTIFIERS.has(name) || declared.has(name) || name in scope) {
          return;
        }
        report({
          kind: 'unknown-function',
          name,
          message: `${name}() is not a Strudel function.`,
          ...loc(callee),
        });
        return;
      }
      if (callee.type === 'MemberExpression' && !callee.computed && callee.property.type === 'Identifier') {
        const method = callee.property.name;
        if (isKnownMethod(callee.object, method, { scope, declared, Pattern, scopeLoaded })) {
          return;
        }
        report({
          kind: 'unknown-function',
          name: method,
          message: `.${method}() is not a Strudel function.`,
          ...loc(callee.property),
        });
      }
    },
  });

  // 4. Sound names in s("...") / sound("..."), against the loaded sound map.
  if (soundsLoaded) {
    const banks = collectBanks(ast, miniAsts);
    for (const [node, leaves] of miniAsts) {
      if (!isSoundArgument(node, parents)) {
        continue;
      }
      for (const leaf of leaves) {
        const name = soundNameOf(leaf);
        if (!name || isKnownSound(name, sounds, banks)) {
          continue;
        }
        const leafOffset = node.start + leaf.location_.start.offset;
        report({
          kind: 'unknown-sound',
          name,
          message: `"${name}" is not a loaded sound.`,
          ...lineColumnAt(code, leafOffset),
        });
      }
    }
  }

  if (errors.length) {
    return result(errors);
  }

  // 5. Final pass through the real transpiler, to catch anything the steps above do not model
  //    (registered languages such as mondo`...`, tidal`...`, widgets).
  try {
    transpiler(code, { wrapAsync: true, addReturn: true, emitMiniLocations: true, emitWidgets: false });
  } catch (err) {
    errors.push({ kind: 'syntax', message: stripAcornLocation(err.message), ...lineColumnFromError(err) });
  }

  return result(errors);
}

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

function readSoundMap(scope) {
  try {
    return scope.soundMap?.get?.();
  } catch {
    return undefined;
  }
}

// Strings the transpiler turns into mini-notation: double-quoted literals and untagged template literals.
function asMiniString(node, parent) {
  if (node.type === 'Literal' && typeof node.value === 'string' && node.raw?.[0] === '"') {
    return { node, value: node.value };
  }
  if (node.type === 'TemplateLiteral' && parent?.type !== 'TaggedTemplateExpression') {
    // Same as the transpiler: only the first quasi is used.
    return { node, value: node.quasis[0]?.value.raw ?? '' };
  }
  return null;
}

function stripAcornLocation(message) {
  return message.replace(/\s*\(\d+:\d+\)$/, '');
}

function lineColumnFromError(err) {
  return err?.loc ? { line: err.loc.line, column: err.loc.column } : {};
}

function loc(node) {
  return node.loc ? { line: node.loc.start.line, column: node.loc.start.column } : {};
}

function lineColumnAt(code, offset) {
  const before = code.slice(0, offset);
  const lines = before.split('\n');
  return { line: lines.length, column: lines[lines.length - 1].length };
}

function truncate(text, max = 40) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

// Every name the code declares itself, anywhere. Scope-insensitive on purpose: a false "known" is
// better than a false "unknown" that makes the model rewrite correct code.
function collectDeclaredNames(ast) {
  const names = new Set();
  const addPattern = (pattern) => {
    if (!pattern) return;
    switch (pattern.type) {
      case 'Identifier':
        names.add(pattern.name);
        break;
      case 'ObjectPattern':
        pattern.properties.forEach((p) => addPattern(p.type === 'RestElement' ? p.argument : p.value));
        break;
      case 'ArrayPattern':
        pattern.elements.forEach(addPattern);
        break;
      case 'RestElement':
        addPattern(pattern.argument);
        break;
      case 'AssignmentPattern':
        addPattern(pattern.left);
        break;
    }
  };
  walk(ast, {
    enter(node) {
      if (node.type === 'VariableDeclarator') addPattern(node.id);
      if (node.type === 'FunctionDeclaration' || node.type === 'ClassDeclaration') addPattern(node.id);
      if (node.type === 'FunctionExpression' || node.type === 'ArrowFunctionExpression') {
        if (node.id) addPattern(node.id);
        node.params.forEach(addPattern);
      }
      if (node.type === 'FunctionDeclaration') node.params.forEach(addPattern);
      if (node.type === 'CatchClause') addPattern(node.param);
    },
  });
  return names;
}

function isKnownMethod(object, method, { scope, declared, Pattern, scopeLoaded }) {
  // Calls on a named object we can see, e.g. Math.floor or a user variable.
  if (object.type === 'Identifier') {
    if (declared.has(object.name)) {
      return true; // user value of unknown type
    }
    if (object.name in scope) {
      const target = scope[object.name];
      if (target != null && method in Object(target)) {
        return true;
      }
    }
  }
  if (BUILTIN_PROTOTYPES.some((proto) => method in proto)) {
    return true;
  }
  if (!scopeLoaded) {
    return true; // cannot judge pattern methods without the Pattern class
  }
  return method in Pattern.prototype;
}

// Is this string the first argument of s(...)/sound(...) or .s(...)/.sound(...)?
function isSoundArgument(node, parents) {
  const call = parents.get(node);
  if (call?.type !== 'CallExpression' || call.arguments[0] !== node) {
    return false;
  }
  const { callee } = call;
  if (callee.type === 'Identifier') {
    return SOUND_FUNCTIONS.has(callee.name);
  }
  return (
    callee.type === 'MemberExpression' &&
    !callee.computed &&
    callee.property.type === 'Identifier' &&
    SOUND_FUNCTIONS.has(callee.property.name)
  );
}

// Bank names written as string literals in .bank("...") calls, lower-case.
function collectBanks(ast, miniAsts) {
  const banks = new Set();
  walk(ast, {
    enter(node) {
      if (
        node.type === 'CallExpression' &&
        node.callee.type === 'MemberExpression' &&
        !node.callee.computed &&
        node.callee.property.name === 'bank'
      ) {
        const arg = node.arguments[0];
        const leaves = arg && miniAsts.get(arg);
        if (leaves) {
          leaves.forEach((leaf) => banks.add(String(leaf.source_).toLowerCase()));
        } else if (arg?.type === 'Literal' && typeof arg.value === 'string') {
          banks.add(arg.value.toLowerCase());
        }
      }
    },
  });
  return banks;
}

// "bd:3" -> "bd". Numbers and rests are not sound names.
function soundNameOf(leaf) {
  const source = String(leaf.source_ ?? '').trim();
  if (!source || NON_SOUND_ATOMS.has(source)) {
    return null;
  }
  const name = source.split(':')[0];
  if (!name || /^-?\d/.test(name)) {
    return null;
  }
  return name;
}

function isKnownSound(name, sounds, banks) {
  const key = name.toLowerCase();
  if (key in sounds) {
    return true;
  }
  for (const bank of banks) {
    if (`${bank}_${key}` in sounds) {
      return true;
    }
  }
  return false;
}
