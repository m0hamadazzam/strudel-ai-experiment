import { parseForm, sectionAt, type Form } from '@studio/arrange';
import type { CallExpression, Node } from 'estree';
import { chainOf, parseProgram, stringArg, type Located } from './blocks';
import type { Block } from './types';

export type FormPart = { name: string; cycles: number };
export type FormSource = { parts: FormPart[]; argStart: number; argEnd: number; quote: string };
export type CodeEdit = { from: number; to: number; insert: string };

const isFormCall = (node: Node): node is Located<CallExpression> =>
  node.type === 'CallExpression' && node.callee.type === 'Identifier' && node.callee.name === 'form';

// The top-level form("...") call, when its sections are a plain string the map can rewrite.
export function findForm(code: string, program = parseProgram(code)): FormSource | null {
  for (const node of program?.body ?? []) {
    if (node.type !== 'ExpressionStatement' || !isFormCall(node.expression)) continue;
    const arg = stringArg(node.expression);
    if (!arg) return null;
    try {
      const { sections } = parseForm(arg.value);
      const parts = sections.map(({ name, start, end }) => ({ name, cycles: end - start }));
      return { parts, argStart: arg.start, argEnd: arg.end, quote: code[arg.start] };
    } catch {
      return null;
    }
  }
  return null;
}

export const formatForm = (parts: FormPart[]) => parts.map(({ name, cycles }) => `${name}:${cycles}`).join(' ');

export const formEdit = (source: FormSource, parts: FormPart[]): CodeEdit => ({
  from: source.argStart,
  to: source.argEnd,
  insert: `${source.quote}${formatForm(parts)}${source.quote}`,
});

// Moves the border after part `index` to `cycle`, keeping both neighbours at least one cycle long.
export function moveBorder(parts: FormPart[], index: number, cycle: number): FormPart[] {
  const start = parts.slice(0, index).reduce((sum, part) => sum + part.cycles, 0);
  const total = parts[index].cycles + parts[index + 1].cycles;
  const left = Math.max(1, Math.min(total - 1, Math.round(cycle - start)));
  return parts.map((part, i) =>
    i === index ? { ...part, cycles: left } : i === index + 1 ? { ...part, cycles: total - left } : part,
  );
}

export const renamePart = (parts: FormPart[], index: number, name: string) =>
  parts.map((part, i) => (i === index ? { ...part, name } : part));

export const duplicatePart = (parts: FormPart[], index: number) => [
  ...parts.slice(0, index + 1),
  { ...parts[index] },
  ...parts.slice(index + 1),
];

export const removePart = (parts: FormPart[], index: number) =>
  parts.length > 1 ? parts.filter((_, i) => i !== index) : parts;

export const isSectionName = (name: string) => /^[A-Za-z][\w-]*$/.test(name);

// Section names a block plays in, from its literal .during("...") calls; null when it plays everywhere.
export function duringOf(code: string, block: Block, program = parseProgram(code)): Set<string> | null {
  const statement = program?.body.find((node) => (node as Located<Node>).start === block.start);
  if (statement?.type !== 'LabeledStatement' || statement.body.type !== 'ExpressionStatement') return null;
  let names: string[] | null = null;
  for (const call of chainOf(statement.body.expression)) {
    const arg = call.method === 'during' && stringArg(call);
    if (!arg) continue;
    const words = (arg.value as string).trim().split(/\s+/);
    names = names ? names.filter((name) => words.includes(name)) : words;
  }
  return names && new Set(names);
}

// Per cycle: true where the form hides the block.
export function hiddenCycles(form: Form, names: Set<string>, length: number) {
  return Array.from({ length }, (_, cycle) => !names.has(sectionAt(form, cycle) ?? ''));
}
