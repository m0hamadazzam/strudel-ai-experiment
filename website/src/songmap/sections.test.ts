import { parseForm } from '@studio/arrange';
import { describe, expect, it } from 'vitest';
import { findBlocks } from './blocks';
import {
  duplicatePart,
  duringOf,
  findForm,
  formEdit,
  hiddenCycles,
  moveBorder,
  removePart,
  renamePart,
} from './sections';

const code = `form("intro:4 drop:8 outro:4")
$drums: s("bd*4").during("drop outro")
$pad: note("c3").s("sawtooth")`;

const apply = (text: string, edit: { from: number; to: number; insert: string }) =>
  text.slice(0, edit.from) + edit.insert + text.slice(edit.to);

describe('form in the code', () => {
  it('finds the sections and rewrites only the string', () => {
    const source = findForm(code)!;
    expect(source.parts.map((part) => part.cycles)).toEqual([4, 8, 4]);
    const next = apply(code, formEdit(source, moveBorder(source.parts, 0, 6)));
    expect(next.split('\n')[0]).toBe('form("intro:6 drop:6 outro:4")');
  });

  it('leaves forms it cannot rewrite to the code', () => {
    expect(findForm('const f = "a:4"\nform(f)')).toBeNull();
    expect(findForm('$x: s("bd")')).toBeNull();
  });

  it('keeps both sides of a moved border at least one cycle', () => {
    const parts = findForm(code)!.parts;
    expect(moveBorder(parts, 1, 100).map((part) => part.cycles)).toEqual([4, 11, 1]);
    expect(moveBorder(parts, 1, -5).map((part) => part.cycles)).toEqual([4, 1, 11]);
  });

  it('renames, duplicates and removes sections', () => {
    const parts = findForm(code)!.parts;
    expect(renamePart(parts, 0, 'start')[0].name).toBe('start');
    expect(duplicatePart(parts, 1).map((part) => part.name)).toEqual(['intro', 'drop', 'drop', 'outro']);
    expect(removePart(parts, 0).map((part) => part.name)).toEqual(['drop', 'outro']);
    expect(removePart([parts[0]], 0)).toHaveLength(1);
  });
});

describe('during in the map', () => {
  it('reads literal .during() names and marks the hidden cycles', () => {
    const [drums, pad] = findBlocks(code);
    const names = duringOf(code, drums)!;
    expect([...names]).toEqual(['drop', 'outro']);
    expect(duringOf(code, pad)).toBeNull();
    const hidden = hiddenCycles(parseForm('intro:4 drop:8 outro:4'), names, 18);
    expect(hidden.map(Number).join('')).toBe('111100000000000011');
  });
});
