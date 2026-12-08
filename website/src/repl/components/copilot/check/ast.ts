import type { CallExpression, Node, Pattern, Program } from 'estree';
import { walk } from 'estree-walker';
import type { Located, MiniLeaf } from './types';

export type Parents = Map<Node, Node | null>;
export type MiniString = { node: Located; value: string };

const SOUND_FUNCTIONS = new Set(['s', 'sound']);

// Strings the transpiler turns into mini-notation: double-quoted literals and untagged template literals.
function asMiniString(node: Node, parent: Node | null): MiniString | null {
  if (node.type === 'Literal' && typeof node.value === 'string' && node.raw?.[0] === '"') {
    return { node: node as Located, value: node.value };
  }
  if (node.type === 'TemplateLiteral' && parent?.type !== 'TaggedTemplateExpression') {
    return { node: node as Located, value: node.quasis[0]?.value.raw ?? '' };
  }
  return null;
}

export function indexTree(ast: Program) {
  const parents: Parents = new Map();
  const miniStrings: MiniString[] = [];
  walk(ast, {
    enter(node, parent) {
      parents.set(node, parent);
      const mini = asMiniString(node, parent);
      if (mini) miniStrings.push(mini);
    },
  });
  return { parents, miniStrings };
}

function addPatternNames(pattern: Pattern | null | undefined, names: Set<string>) {
  if (!pattern) return;
  if (pattern.type === 'Identifier') names.add(pattern.name);
  if (pattern.type === 'RestElement') addPatternNames(pattern.argument, names);
  if (pattern.type === 'AssignmentPattern') addPatternNames(pattern.left, names);
  if (pattern.type === 'ArrayPattern') pattern.elements.forEach((p) => addPatternNames(p, names));
  if (pattern.type === 'ObjectPattern') {
    pattern.properties.forEach((p) => addPatternNames(p.type === 'RestElement' ? p.argument : p.value, names));
  }
}

// Scope-insensitive on purpose: a false "known" is better than a false "unknown" that makes the model rewrite correct code.
export function collectDeclaredNames(ast: Program) {
  const names = new Set<string>();
  walk(ast, {
    enter(node) {
      if (node.type === 'VariableDeclarator') addPatternNames(node.id, names);
      if (node.type === 'ClassDeclaration') addPatternNames(node.id, names);
      if (node.type === 'CatchClause') addPatternNames(node.param, names);
      if (
        node.type === 'FunctionDeclaration' ||
        node.type === 'FunctionExpression' ||
        node.type === 'ArrowFunctionExpression'
      ) {
        if ('id' in node) addPatternNames(node.id, names);
        node.params.forEach((p) => addPatternNames(p, names));
      }
    },
  });
  return names;
}

const calleeName = (call: CallExpression) => {
  const { callee } = call;
  if (callee.type === 'Identifier') return callee.name;
  if (callee.type === 'MemberExpression' && !callee.computed && callee.property.type === 'Identifier') {
    return callee.property.name;
  }
  return undefined;
};

export function isSoundArgument(node: Node, parents: Parents) {
  const call = parents.get(node);
  if (call?.type !== 'CallExpression' || call.arguments[0] !== node) return false;
  return SOUND_FUNCTIONS.has(calleeName(call) ?? '');
}

// Bank names written as string literals in .bank("...") calls, lower-case.
export function collectBanks(ast: Program, miniAsts: Map<Node, MiniLeaf[]>) {
  const banks = new Set<string>();
  walk(ast, {
    enter(node) {
      if (node.type !== 'CallExpression' || node.callee.type !== 'MemberExpression') return;
      if (calleeName(node) !== 'bank') return;
      const arg = node.arguments[0];
      const leaves = arg && miniAsts.get(arg);
      if (leaves) leaves.forEach((leaf) => banks.add(String(leaf.source_).toLowerCase()));
      else if (arg?.type === 'Literal' && typeof arg.value === 'string') banks.add(arg.value.toLowerCase());
    },
  });
  return banks;
}
