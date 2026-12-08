import { maskInfo, parseProgram, type MaskInfo } from './blocks';
import { formatMask, maskAt } from './mask';
import type { Block } from './types';

export type MaskEdit = { from: number; to: number; insert: string; line: number; before: string; after: string };

export type EditableMask = { bits: boolean[]; info: Exclude<MaskInfo, { kind: 'locked' }> };

/** The block's mask over the song, or why it cannot be edited from the map. */
export function readMask(code: string, block: Block, length: number): EditableMask | { reason: string } {
  const program = parseProgram(code);
  const info = maskInfo(code, block, program);
  if (info.kind === 'locked') return { reason: info.reason };
  if (info.kind === 'none') {
    const statement = code.slice(block.exprStart, block.exprEnd);
    if (!/\)\s*$/.test(statement)) return { reason: 'block is not a call chain' };
    return { info, bits: Array<boolean>(length).fill(true) };
  }
  return { info, bits: Array.from({ length }, (_, cycle) => maskAt(info.bits, cycle)) };
}

export function setRange(bits: boolean[], from: number, to: number, on: boolean) {
  const [start, end] = [Math.max(0, Math.min(from, to)), Math.min(bits.length, Math.max(from, to))];
  return bits.map((bit, cycle) => (cycle >= start && cycle < end ? on : bit));
}

function lineAround(code: string, offset: number) {
  const start = code.lastIndexOf('\n', offset - 1) + 1;
  const end = code.indexOf('\n', offset);
  return { start, text: code.slice(start, end === -1 ? code.length : end) };
}

/** The text change that gives the block the new mask, adding `.mask()` when it has none. */
export function maskEdit(code: string, block: Block, mask: EditableMask, bits: boolean[]): MaskEdit {
  const { info } = mask;
  const edit =
    info.kind === 'editable'
      ? { from: info.argStart, to: info.argEnd, insert: `${info.quote}${formatMask(bits)}${info.quote}` }
      : { from: block.exprEnd, to: block.exprEnd, insert: `.mask("${formatMask(bits)}")` };
  const next = code.slice(0, edit.from) + edit.insert + code.slice(edit.to);
  const before = lineAround(code, edit.from);
  const after = lineAround(next, edit.from);
  const line = code.slice(0, edit.from).split('\n').length;
  return { ...edit, line, before: before.text, after: after.text };
}
