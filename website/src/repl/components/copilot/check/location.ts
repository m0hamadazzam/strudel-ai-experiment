import type { Node } from 'estree';

export const stripAcornLocation = (message: string) => message.replace(/\s*\(\d+:\d+\)$/, '');

export const loc = (node: Node) => (node.loc ? { line: node.loc.start.line, column: node.loc.start.column } : {});

export function lineColumnAt(code: string, offset: number) {
  const lines = code.slice(0, offset).split('\n');
  return { line: lines.length, column: lines[lines.length - 1].length };
}

export function errorLocation(err: unknown) {
  const at = (err as { loc?: { line: number; column: number } })?.loc;
  return at ? { line: at.line, column: at.column } : {};
}

export const errorMessage = (err: unknown) => stripAcornLocation(String((err as Error)?.message ?? err));

export const truncate = (text: string, max = 40) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);
