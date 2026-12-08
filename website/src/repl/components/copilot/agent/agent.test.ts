import { evalScope } from '@strudel/core';
import { beforeAll, describe, expect, it } from 'vitest';
import { applyHunks, buildHunks } from './diff';
import { applyEdit } from './workspace';
import { checkCode } from '../check/checkCode';
import { endsTurn, lastStepIsFinal, type AgentMessage, type Outcome } from './turn';

describe('buildHunks', () => {
  const cases = [
    ['a\nb\nc\n', 'a\nB\nc\n'],
    ['a\nb\nc\n', 'a\nb\nc\nd\n'],
    ['a\nb\nc\n', 'b\nc\n'],
    ['', 's("bd")\n'],
    ['x', 'y'],
    ['$kick: s("bd*4")\n$hat: s("hh*8")', '$kick: s("bd*4").gain(1.2)\n$hat: s("hh*8")\n$bass: note("c2")'],
  ];
  it.each(cases)('rebuilds the target exactly (%#)', (base, target) => {
    const hunks = buildHunks(base, target, 'm1');
    expect(hunks.length).toBeGreaterThan(0);
    expect(applyHunks(base, hunks)).toBe(target);
    for (const h of hunks) expect(base.slice(h.start, h.end)).toBe(h.oldText);
  });
  it('returns nothing when unchanged', () => {
    expect(buildHunks('same', 'same', 'm1')).toEqual([]);
  });
  it('merges a removal and the following addition into one replace', () => {
    const [h] = buildHunks('a\nb\n', 'a\nc\n', 'm1');
    expect(h).toMatchObject({ op: 'replace', oldText: 'b\n', newText: 'c\n' });
  });
});

describe('applyEdit', () => {
  it('replaces a unique snippet', () => {
    expect(applyEdit('s("bd sd")', { old_string: 'sd', new_string: 'cp' })).toEqual({
      ok: true,
      code: 's("bd cp")',
      replaced: 1,
    });
  });
  it('refuses a missing snippet', () => {
    expect(applyEdit('s("bd")', { old_string: 'hh', new_string: 'oh' }).ok).toBe(false);
  });
  it('refuses an ambiguous snippet unless replace_all', () => {
    expect(applyEdit('bd bd', { old_string: 'bd', new_string: 'sd' }).ok).toBe(false);
    expect(applyEdit('bd bd', { old_string: 'bd', new_string: 'sd', replace_all: true })).toMatchObject({
      ok: true,
      code: 'sd sd',
      replaced: 2,
    });
  });
  it('does not expand $ patterns in the replacement', () => {
    expect(applyEdit('x', { old_string: 'x', new_string: "$kick: s('bd') $&" })).toMatchObject({
      code: "$kick: s('bd') $&",
    });
  });
});

describe('checkCode', () => {
  // Load the Strudel runtime into globalThis, as the REPL does.
  beforeAll(async () => {
    await evalScope(import('@strudel/core'), import('@strudel/mini'));
  });

  it('accepts valid code', () => {
    expect(checkCode('$kick: s("bd*4")').ok).toBe(true);
  });
  it('reports mini-notation errors', () => {
    expect(checkCode('s("bd [sd hh")').errors[0].kind).toBe('mini');
  });
  it('knows names the REPL adds on first play, like setcpm', () => {
    expect(checkCode('setcpm(120/4)\n$a: s("bd")').ok).toBe(true);
  });
  it('treats unknown sounds as warnings, not errors', () => {
    const result = checkCode('s("nosuchsound")');
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });
  it('reports functions that do not exist', () => {
    expect(checkCode('s("bd").fastt(2)').errors[0]).toMatchObject({ kind: 'unknown-function', name: 'fastt' });
  });
  it('reports JavaScript syntax errors with a line', () => {
    const { errors } = checkCode('s("bd")\nnote("c e").fast(2');
    expect(errors[0]).toMatchObject({ kind: 'syntax', line: 2 });
  });
});

describe('endsTurn', () => {
  const clean = { ok: true, check: { ok: true, problems: [] } };
  it('ends the turn on a final edit that checks clean', () => {
    expect(endsTurn('edit_code', { final_reply: 'Added a pad.' }, clean)).toBe(true);
    expect(endsTurn('write_code', { final_reply: 'Added a pad.' }, clean)).toBe(true);
  });
  it('keeps going when the edit is not final, fails, or has unknown sounds', () => {
    expect(endsTurn('edit_code', {}, clean)).toBe(false);
    expect(endsTurn('edit_code', { final_reply: 'Added a pad.' }, { ok: false, error: 'not found' })).toBe(false);
    expect(
      endsTurn('edit_code', { final_reply: 'Added a pad.' }, { ok: true, check: { ok: false, problems: [{}] } }),
    ).toBe(false);
    expect(
      endsTurn('edit_code', { final_reply: 'Added a pad.' }, { ok: true, check: { ok: true, soundWarnings: [{}] } }),
    ).toBe(false);
    expect(endsTurn('check_code', { final_reply: 'Added a pad.' }, clean)).toBe(false);
  });
});

describe('lastStepIsFinal', () => {
  const tool = (id: string) => ({ type: 'tool-edit_code', toolCallId: id, state: 'output-available' });
  const message = (...parts: object[]) => ({ id: 'a', role: 'assistant', parts }) as unknown as AgentMessage;
  const outcomes = (entries: [string, Outcome][]) => new Map(entries);

  it('only looks at the last step', () => {
    const msg = message(tool('1'), { type: 'step-start' }, tool('2'));
    expect(
      lastStepIsFinal(
        msg,
        outcomes([
          ['1', 'failed'],
          ['2', 'final'],
        ]),
      ),
    ).toBe(true);
  });

  it('is not final when a call in the step failed or the last call was not final', () => {
    expect(
      lastStepIsFinal(
        message(tool('1'), tool('2')),
        outcomes([
          ['1', 'failed'],
          ['2', 'final'],
        ]),
      ),
    ).toBe(false);
    expect(lastStepIsFinal(message(tool('1')), outcomes([['1', 'ok']]))).toBe(false);
    expect(lastStepIsFinal(message({ type: 'text', text: 'hi' }), outcomes([]))).toBe(false);
  });
});
