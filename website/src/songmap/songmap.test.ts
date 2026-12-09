import * as core from '@strudel/core';
import * as mini from '@strudel/mini';
import * as tonal from '@strudel/tonal';
import { transpiler } from '@strudel/transpiler';
import * as arrange from '@studio/arrange';
import { beforeAll, describe, expect, it } from 'vitest';
import { findBlocks, songLength } from './blocks';
import { demoSong } from './demo.mjs';
import { SongMapper } from './mapper';
import { alternationLength, formatMask, parseMask } from './mask';
import { captureLabels, songInput, takeCaptured } from './session';
import type { LayerSource, QueryablePattern, SongMapSnapshot } from './types';

type Input = ReturnType<typeof songInput>;
let evaluate: (code: string) => Promise<Input>;

beforeAll(async () => {
  await core.evalScope(core, mini, tonal, arrange.scope);
  let input: Input;
  const repl = core.repl({
    getTime: () => 0,
    transpiler,
    beforeEval: captureLabels,
    afterEval: ({ code, pattern }: { code: string; pattern: QueryablePattern }) => {
      input = songInput(code, takeCaptured(), pattern);
    },
  });
  evaluate = async (code) => {
    await repl.evaluate(code, false);
    return input;
  };
});

const mapOf = async (code: string, length?: number) => {
  let snapshot: SongMapSnapshot | null = null;
  const mapper = new SongMapper(
    (next) => (snapshot = next),
    () => {},
  );
  const input = await evaluate(code);
  mapper.update(input.sources, length ?? input.length, input.masks, input.form);
  mapper.flush();
  return snapshot! as SongMapSnapshot;
};

const counts = (snapshot: SongMapSnapshot, name: string) =>
  snapshot.layers.find((layer) => layer.name === name)!.cells.map((cell) => cell!.count);

describe('masks', () => {
  it('reads and writes on/off sequences', () => {
    expect(parseMask('<0!2 1 x@2 ~>')).toEqual([false, false, true, true, true, false]);
    expect(parseMask('<1 0>/2')).toEqual([true, true, false, false]);
    expect(parseMask('<0 c3>')).toBe(null);
    expect(formatMask([false, false, false, false, true, true])).toBe('<0!4 1!2>');
    expect(alternationLength('<x@7 ~>/8')).toBe(64);
  });
});

describe('song map', () => {
  it('finds the $ blocks and the song length', () => {
    const blocks = findBlocks(demoSong);
    expect(blocks.map((block) => block.name)).toEqual(['kick', 'hats', 'bass', 'chords', 'lead']);
    expect(blocks[0].line).toBe(2);
    expect(songLength(demoSong)).toBe(32);
  });

  it('maps the demo song cycle by cycle', async () => {
    const map = await mapOf(demoSong);
    expect(map.length).toBe(32);
    expect(map.done).toBe(map.total);
    expect(counts(map, 'kick').slice(0, 6)).toEqual([0, 0, 0, 0, 4, 4]);
    expect(counts(map, 'hats').slice(7, 9)).toEqual([0, 4]);
    expect(counts(map, 'bass').slice(15, 21)).toEqual([5, 0, 0, 0, 0, 5]);
    expect(counts(map, 'lead').slice(15, 17)).toEqual([0, 4]);
    const lead = map.layers.find((layer) => layer.name === 'lead')!.cells[16]!;
    expect([lead.low, lead.high]).toEqual([48, 58]);
  });

  it('warns that the chords drop out where the voicing is unknown', async () => {
    const map = await mapOf(demoSong);
    expect(counts(map, 'chords').slice(0, 4)).toEqual([5, 0, 5, 5]);
    expect(map.warnings.map((warning) => warning.message)).toEqual(['chords is silent on cycles 1, 5, 9 and 5 more']);
  });

  it('flags random cycles as maybe', async () => {
    const map = await mapOf('$hats: s("hh*8").degradeBy(.5)\n$kick: s("bd*4").degrade().seed(1)', 16);
    expect(map.layers[0].cells.some((cell) => cell!.maybe)).toBe(true);
    expect(map.layers[1].cells.some((cell) => cell!.maybe)).toBe(false);
  });

  it('maps unlabeled code as one lane', async () => {
    const map = await mapOf('s("bd sd")', 16);
    expect(map.layers.map((layer) => layer.name)).toEqual(['pattern']);
    expect(counts(map, 'pattern')[0]).toBe(2);
  });

  it('only recomputes layers whose code changed', async () => {
    const queries = new Map<string, number>();
    const counted = (sources: LayerSource[]) =>
      sources.map((source) => ({
        ...source,
        pattern: {
          queryArc: (...args: Parameters<QueryablePattern['queryArc']>) => {
            queries.set(source.name, (queries.get(source.name) ?? 0) + 1);
            return source.pattern.queryArc(...args);
          },
        },
      }));
    const mapper = new SongMapper(
      () => {},
      () => {},
    );
    mapper.update(counted((await evaluate(demoSong)).sources), 32);
    mapper.flush();
    queries.clear();
    mapper.update(counted((await evaluate(demoSong.replace('gain(.5)', 'gain(.6)'))).sources), 32);
    mapper.flush();
    expect([...queries.keys()]).toEqual(['hats']);
  });

  it('maps a 256 cycle song quickly', async () => {
    const started = performance.now();
    const map = await mapOf(demoSong, 256);
    const elapsed = performance.now() - started;
    expect(map.done).toBe(256 * 5);
    expect(elapsed).toBeLessThan(500);
  });
});

describe('sections', () => {
  it('sizes the map to the form and does not warn where .during() hides a block', async () => {
    arrange.formHooks.beforeEval();
    const map = await mapOf('form("intro:4 drop:12")\n$kick: s("bd*4").during("drop")');
    arrange.formHooks.beforeEval();
    arrange.formHooks.afterEval();
    expect(map.length).toBe(16);
    expect(map.form?.sections.map((section) => section.name)).toEqual(['intro', 'drop']);
    expect(map.layers[0].hidden?.slice(0, 5)).toEqual([true, true, true, true, false]);
    expect(map.warnings).toEqual([]);
  });
});
