import { describe, expect, it } from 'vitest';
import { findBlocks } from './blocks';
import { demoSong } from './demo.mjs';
import { maskEdit, readMask, setRange, type EditableMask } from './rewrite';

describe('mask rewrite', () => {
  const blockOf = (code: string, name: string) => findBlocks(code).find((block) => block.name === name)!;
  const rewrite = (code: string, name: string, change: (bits: boolean[]) => boolean[], length = 32) => {
    const block = blockOf(code, name);
    const mask = readMask(code, block, length);
    if (!('bits' in mask)) return mask.reason;
    const edit = maskEdit(code, block, mask, change(mask.bits));
    return code.slice(0, edit.from) + edit.insert + code.slice(edit.to);
  };

  it('moves where a layer starts', () => {
    const next = rewrite(demoSong, 'kick', (bits) => setRange(bits, 4, 8, false));
    expect(next).toContain('$kick: s("bd*4").bank("RolandTR909").mask("<0!8 1!24>")');
    expect(next.replace('<0!8 1!24>', '<0!4 1!28>')).toBe(demoSong);
  });

  it('cuts a range out of a layer', () => {
    const next = rewrite(demoSong, 'lead', (bits) => setRange(bits, 24, 28, false));
    expect(next).toContain('.mask("<0!16 1!8 0!4 1!4>")');
  });

  it('adds a mask to a block without one', () => {
    const next = rewrite(demoSong, 'chords', (bits) => setRange(bits, 0, 8, false));
    expect(next).toContain('.room(.4).mask("<0!8 1!24>")');
  });

  it('keeps the quote style and expands short masks over the song', () => {
    const code = "$a: s('hh').mask('<1 0>')";
    expect(rewrite(code, 'a', (bits) => setRange(bits, 0, 1, false), 4)).toBe(
      "$a: s('hh').mask('<0!3 1>')".replace('1>', '1>').replace('<0!3 1>', '<0!2 1 0>'),
    );
  });

  it('refuses masks it cannot rewrite safely', () => {
    expect(rewrite('$a: s("hh").mask("<1 0>").slow(2)', 'a', (b) => b)).toBe('.slow() after the mask');
    expect(rewrite('$a: s("hh").mask(pat)', 'a', (b) => b)).toBe('mask is not a plain on/off sequence');
    expect(rewrite('$a: s("hh").mask("<1 [0 1]>")', 'a', (b) => b)).toBe('mask is not a plain on/off sequence');
    expect(rewrite('$a: s("hh").mask("<1 0>").mask("<1 1 0>")', 'a', (b) => b)).toBe('more than one mask');
  });

  it('shows the changed line before and after', () => {
    const block = blockOf(demoSong, 'hats');
    const mask = readMask(demoSong, block, 32) as EditableMask;
    const edit = maskEdit(demoSong, block, mask, setRange(mask.bits, 8, 12, false));
    expect(edit.line).toBe(3);
    expect(edit.before).toContain('<0!8 1!24>');
    expect(edit.after).toContain('<0!12 1!20>');
  });
});
