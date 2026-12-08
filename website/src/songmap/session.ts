import { Pattern } from '@strudel/core';
import { atom } from 'nanostores';
import { usesRandomness } from './analyze';
import { findBlocks, maskInfo, parseProgram, songLength } from './blocks';
import { SongMapper } from './mapper';
import type { Block, LayerSource, QueryablePattern, SongMapSnapshot } from './types';

export type SongMapState = {
  snapshot: SongMapSnapshot | null;
  code: string;
  blocks: Block[];
  stale: boolean;
  error: string | null;
};

type Captured = { label: string; pattern: QueryablePattern };

export const songMapState = atom<SongMapState>({ snapshot: null, code: '', blocks: [], stale: false, error: null });

const mapper = new SongMapper((snapshot) => songMapState.set({ ...songMapState.get(), snapshot }));
mapper.setPaused(true);

let captured: Captured[] = [];

/** Stable across edits: the label plus how many blocks before it share that label. */
export const layerId = (blocks: Block[], block: Block) =>
  `${block.label}#${blocks.filter((other) => other.label === block.label).indexOf(block)}`;

export function layerSources(code: string, calls: Captured[], whole?: QueryablePattern): LayerSource[] {
  const program = parseProgram(code);
  const blocks = findBlocks(code, program);
  const prelude = blocks.reduceRight((rest, block) => rest.slice(0, block.start) + rest.slice(block.end), code);
  const used = new Set<Block>();
  const sources = calls.flatMap(({ label, pattern }) => {
    const block = blocks.find((candidate) => candidate.label === label && !used.has(candidate));
    if (!block) return [];
    used.add(block);
    const text = code.slice(block.start, block.end);
    return [
      {
        id: layerId(blocks, block),
        name: block.name,
        key: `${prelude}\u0000${text}`,
        pattern,
        muted: block.muted,
        random: usesRandomness(prelude) || usesRandomness(text),
        block,
      },
    ];
  });
  if (sources.length || !whole) return sources;
  return [{ id: 'pattern', name: 'pattern', key: code, pattern: whole, muted: false, random: usesRandomness(code) }];
}

export function masksOf(code: string, sources: LayerSource[]) {
  const program = parseProgram(code);
  const masks = new Map<string, boolean[]>();
  for (const { id, block } of sources) {
    const info = block && maskInfo(code, block, program);
    if (info?.kind === 'editable') masks.set(id, info.bits);
  }
  return masks;
}

/** Hooks for the REPL: record each `$name:` pattern while the code evaluates. */
export const songMapHooks = {
  beforeEval() {
    captured = [];
    const register = Pattern.prototype.p;
    Pattern.prototype.p = function (this: QueryablePattern, label: string) {
      captured.push({ label, pattern: this });
      return register.call(this, label);
    };
  },
  afterEval(code: string, pattern: QueryablePattern) {
    const sources = layerSources(code, captured, pattern);
    captured = [];
    songMapState.set({ ...songMapState.get(), code, blocks: findBlocks(code), stale: false, error: null });
    mapper.update(sources, songLength(code), masksOf(code, sources));
  },
  onEvalError(error: unknown) {
    captured = [];
    const message = error instanceof Error ? error.message : String(error);
    songMapState.set({ ...songMapState.get(), stale: true, error: message });
  },
};

export const setSongMapVisible = (visible: boolean) => mapper.setPaused(!visible);
