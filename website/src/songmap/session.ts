import { Pattern } from '@strudel/core';
import type { Program } from 'estree';
import { atom } from 'nanostores';
import { usesRandomness } from './analyze';
import { findBlocks, maskInfo, parseProgram, songLength } from './blocks';
import { SongMapper } from './mapper';
import type { Block, LayerSource, QueryablePattern, SongMapSnapshot } from './types';

export type SongMapState = { snapshot: SongMapSnapshot | null; stale: boolean; error: string | null };
export type Captured = { label: string; pattern: QueryablePattern };

export const songMapState = atom<SongMapState>({ snapshot: null, stale: false, error: null });

const mapper = new SongMapper((snapshot) => songMapState.set({ ...songMapState.get(), snapshot }));
mapper.setPaused(true);

let captured: Captured[] = [];

// Strudel's repl redefines Pattern.prototype.p before each evaluation, so this wraps it afresh every time.
export function captureLabels() {
  captured = [];
  const register = Pattern.prototype.p;
  Pattern.prototype.p = function (this: QueryablePattern, label: string) {
    captured.push({ label, pattern: this });
    return register.call(this, label);
  };
}

export function takeCaptured() {
  const calls = captured;
  captured = [];
  return calls;
}

// Stable across edits: the label plus how many blocks before it share that label.
export const layerId = (blocks: Block[], block: Block) =>
  `${block.label}#${blocks.filter((other) => other.label === block.label).indexOf(block)}`;

function layerSources(
  code: string,
  program: Program | null,
  calls: Captured[],
  whole?: QueryablePattern,
): LayerSource[] {
  const blocks = findBlocks(code, program);
  const prelude = blocks.reduceRight((rest, block) => rest.slice(0, block.start) + rest.slice(block.end), code);
  const used = new Set<Block>();
  const sources = calls.flatMap(({ label, pattern }) => {
    const block = blocks.find((candidate) => candidate.label === label && !used.has(candidate));
    if (!block) return [];
    used.add(block);
    const text = code.slice(block.start, block.end);
    const random = usesRandomness(prelude) || usesRandomness(text);
    const key = `${prelude}\u0000${text}`;
    return [{ id: layerId(blocks, block), name: block.name, key, pattern, muted: block.muted, random, block }];
  });
  if (sources.length || !whole) return sources;
  return [{ id: 'pattern', name: 'pattern', key: code, pattern: whole, muted: false, random: usesRandomness(code) }];
}

function masksOf(code: string, program: Program | null, sources: LayerSource[]) {
  const masks = new Map<string, boolean[]>();
  for (const { id, block } of sources) {
    const info = block && maskInfo(code, block, program);
    if (info?.kind === 'editable') masks.set(id, info.bits);
  }
  return masks;
}

export function songInput(code: string, calls: Captured[], whole?: QueryablePattern) {
  const program = parseProgram(code);
  const sources = layerSources(code, program, calls, whole);
  return { sources, length: songLength(code, program), masks: masksOf(code, program, sources) };
}

export const songMapHooks = {
  beforeEval: captureLabels,
  afterEval(code: string, pattern: QueryablePattern) {
    songMapState.set({ ...songMapState.get(), stale: false, error: null });
    const { sources, length, masks } = songInput(code, takeCaptured(), pattern);
    mapper.update(sources, length, masks);
  },
  onEvalError(error: unknown) {
    takeCaptured();
    const message = error instanceof Error ? error.message : String(error);
    songMapState.set({ ...songMapState.get(), stale: true, error: message });
  },
};

export const setSongMapVisible = (visible: boolean) => mapper.setPaused(!visible);
