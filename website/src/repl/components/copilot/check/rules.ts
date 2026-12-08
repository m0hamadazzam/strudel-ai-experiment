import type { Identifier, Node, Program } from 'estree';
import { walk } from 'estree-walker';
import { collectBanks, isSoundArgument, type Parents } from './ast';
import { lineColumnAt, loc } from './location';
import { FORBIDDEN_IDENTIFIERS, isKnownMethod, isKnownSound, soundNameOf, type NameContext } from './names';
import type { CheckError, Located, MiniLeaf, Sounds } from './types';

export type Report = (error: CheckError) => void;

function isPropertyKey(node: Identifier, parent: Node | null | undefined) {
  if (parent?.type === 'MemberExpression') return parent.property === node && !parent.computed;
  if (parent?.type === 'Property') return parent.key === node && !parent.computed;
  return false;
}

function checkIdentifier(node: Identifier, parents: Parents, ctx: NameContext, report: Report) {
  if (!FORBIDDEN_IDENTIFIERS.has(node.name) || ctx.declared.has(node.name)) return;
  if (isPropertyKey(node, parents.get(node))) return;
  report({
    kind: 'forbidden',
    name: node.name,
    message: `${node.name} is Node.js only and is not available in Strudel code.`,
    ...loc(node),
  });
}

function checkCall(callee: Node, ctx: NameContext, report: Report) {
  if (callee.type === 'Identifier') {
    const { name } = callee;
    if (FORBIDDEN_IDENTIFIERS.has(name) || ctx.declared.has(name) || name in ctx.scope) return;
    report({ kind: 'unknown-function', name, message: `${name}() is not a Strudel function.`, ...loc(callee) });
    return;
  }
  if (callee.type !== 'MemberExpression' || callee.computed || callee.property.type !== 'Identifier') return;
  const method = callee.property.name;
  if (isKnownMethod(callee.object, method, ctx)) return;
  report({
    kind: 'unknown-function',
    name: method,
    message: `.${method}() is not a Strudel function.`,
    ...loc(callee.property),
  });
}

export function checkNames(ast: Program, parents: Parents, ctx: NameContext, report: Report) {
  walk(ast, {
    enter(node) {
      if (node.type === 'ImportExpression' || node.type === 'ImportDeclaration') {
        report({
          kind: 'forbidden',
          name: 'import',
          message: 'import is not available in Strudel code.',
          ...loc(node),
        });
      } else if (node.type === 'Identifier') {
        checkIdentifier(node, parents, ctx, report);
      } else if (node.type === 'CallExpression' || node.type === 'NewExpression') {
        checkCall(node.callee, ctx, report);
      }
    },
  });
}

export function checkSounds(
  code: string,
  ast: Program,
  parents: Parents,
  miniAsts: Map<Node, MiniLeaf[]>,
  sounds: Sounds,
  report: Report,
) {
  const banks = collectBanks(ast, miniAsts);
  for (const [node, leaves] of miniAsts) {
    if (!isSoundArgument(node, parents)) continue;
    for (const leaf of leaves) {
      const name = soundNameOf(leaf);
      if (!name || isKnownSound(name, sounds, banks)) continue;
      const offset = (node as Located).start + leaf.location_.start.offset;
      report({
        kind: 'unknown-sound',
        name,
        message: `"${name}" is not a loaded sound.`,
        ...lineColumnAt(code, offset),
      });
    }
  }
}
