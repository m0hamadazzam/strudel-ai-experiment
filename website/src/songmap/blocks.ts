import { parse } from 'acorn';
import type { CallExpression, Expression, LabeledStatement, Literal, Node, Program } from 'estree';
import { alternationLength, parseMask } from './mask';
import type { Block } from './types';

type Located<T> = T & { start: number; end: number; loc: { start: { line: number }; end: { line: number } } };

const ACORN_OPTIONS = { ecmaVersion: 2022, allowAwaitOutsideFunction: true, locations: true } as const;

// Methods that move or stretch time, so a mask before them no longer lines up with cycles.
const TIME_CHANGING = new Set(
  'slow fast hurry early late rev palindrome iter iterBack ply chop striate linger zoom compress fastGap inside outside every firstOf lastOf chunk chunkBack off swing swingBy ribbon segment cpm loopAt fit'.split(
    ' ',
  ),
);

export function parseProgram(code: string): Program | null {
  try {
    return parse(code, ACORN_OPTIONS) as unknown as Program;
  } catch {
    return null;
  }
}

const nameOf = (label: string) => label.replace(/^[_S]?\$|_$/g, '').replace(/^_/, '') || 'layer';

export function findBlocks(code: string, program = parseProgram(code)): Block[] {
  if (!program) return [];
  return program.body
    .filter((node): node is Located<LabeledStatement> => node.type === 'LabeledStatement')
    .filter((node) => node.body.type === 'ExpressionStatement')
    .map((node) => {
      const expr = (node.body as unknown as { expression: Located<Expression> }).expression;
      const label = node.label.name;
      return {
        label,
        name: nameOf(label),
        muted: label.startsWith('_') || label.endsWith('_'),
        start: node.start,
        end: node.end,
        exprStart: expr.start,
        exprEnd: expr.end,
        line: node.loc.start.line,
        endLine: node.loc.end.line,
      };
    });
}

export function chainOf(expr: Node): Array<Located<CallExpression> & { method: string }> {
  const calls = [];
  let node = expr as Node;
  while (node.type === 'CallExpression' && node.callee.type === 'MemberExpression') {
    const property = node.callee.property;
    const method = property.type === 'Identifier' ? property.name : '';
    calls.push(Object.assign(node as Located<CallExpression>, { method }));
    node = node.callee.object;
  }
  return calls;
}

export type MaskInfo =
  | { kind: 'none' }
  | { kind: 'editable'; bits: boolean[]; argStart: number; argEnd: number; quote: string }
  | { kind: 'locked'; reason: string };

const stringArg = (call: CallExpression) => {
  const [arg] = call.arguments as Array<Located<Literal>>;
  return call.arguments.length === 1 && arg.type === 'Literal' && typeof arg.value === 'string' ? arg : null;
};

export function maskInfo(code: string, block: Block, program = parseProgram(code)): MaskInfo {
  const statement = program?.body.find((node) => (node as Located<Node>).start === block.start);
  if (!statement || statement.type !== 'LabeledStatement' || statement.body.type !== 'ExpressionStatement') {
    return { kind: 'locked', reason: 'block not found' };
  }
  const chain = chainOf(statement.body.expression);
  const masks = chain.filter((call) => call.method === 'mask');
  if (!masks.length) return { kind: 'none' };
  if (masks.length > 1) return { kind: 'locked', reason: 'more than one mask' };
  const after = chain.slice(0, chain.indexOf(masks[0]));
  const timeChange = after.find((call) => TIME_CHANGING.has(call.method));
  if (timeChange) return { kind: 'locked', reason: `.${timeChange.method}() after the mask` };
  const arg = stringArg(masks[0]);
  const bits = arg && parseMask(arg.value as string);
  if (!arg || !bits) return { kind: 'locked', reason: 'mask is not a plain on/off sequence' };
  return { kind: 'editable', bits, argStart: arg.start, argEnd: arg.end, quote: code[arg.start] };
}

/** Cycles the song seems to span: the longest `<...>` sequence in the code, at least 16, at most 256. */
export function songLength(code: string, program = parseProgram(code)): number {
  let longest = 0;
  const visit = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    const literal = node as Literal;
    if (literal.type === 'Literal' && typeof literal.value === 'string') {
      longest = Math.max(longest, alternationLength(literal.value) ?? 0);
    }
    for (const child of Object.values(node)) {
      if (Array.isArray(child)) child.forEach(visit);
      else if (child && typeof child === 'object' && 'type' in child) visit(child);
    }
  };
  visit(program);
  return Math.min(256, Math.max(16, Math.ceil(longest / 8) * 8));
}
