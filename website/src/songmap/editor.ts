import { StateEffect, StateField, type Extension } from '@codemirror/state';
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view';
import { atom } from 'nanostores';
import { findBlocks, parseProgram } from './blocks';
import { layerId } from './session';
import type { Block } from './types';

type Highlight = { from: number; to: number; color: string } | null;

const setHighlight = StateEffect.define<Highlight>();

function lineDecorations(state: EditorView['state'], highlight: Highlight): DecorationSet {
  if (!highlight) return Decoration.none;
  const style = `background-color: ${highlight.color}1f; box-shadow: inset 3px 0 ${highlight.color}`;
  const line = Decoration.line({ attributes: { style } });
  const first = state.doc.lineAt(highlight.from).number;
  const last = state.doc.lineAt(Math.min(highlight.to, state.doc.length)).number;
  return Decoration.set(Array.from({ length: last - first + 1 }, (_, i) => line.range(state.doc.line(first + i).from)));
}

const highlightField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(decorations, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setHighlight)) return lineDecorations(tr.state, effect.value);
    }
    return decorations.map(tr.changes);
  },
  provide: (field) => EditorView.decorations.from(field),
});

/** The editor's cursor offset and code, for linking the cursor's block to its lane. */
export const editorCursor = atom({ head: 0, code: '' });

export const songMapEditorExtension: Extension = [
  highlightField,
  EditorView.updateListener.of((update) => {
    if (!update.selectionSet && !update.docChanged && editorCursor.get().code) return;
    editorCursor.set({ head: update.state.selection.main.head, code: update.state.doc.toString() });
  }),
];

let parsed: { code: string; blocks: Block[] } = { code: '', blocks: [] };

/** Blocks of the code as it is now, keeping the last good parse while the code is mid-edit. */
export function currentBlocks(code: string) {
  if (code !== parsed.code) {
    const program = parseProgram(code);
    parsed = { code, blocks: program ? findBlocks(code, program) : parsed.blocks };
  }
  return parsed.blocks;
}

export const blockForLayer = (code: string, id: string) => {
  const blocks = currentBlocks(code);
  return blocks.find((block) => layerId(blocks, block) === id) ?? null;
};

export const layerAtOffset = (code: string, offset: number) => {
  const blocks = currentBlocks(code);
  const block = blocks.find((candidate) => offset >= candidate.start && offset <= candidate.end);
  return block ? layerId(blocks, block) : null;
};

export function highlightBlock(view: EditorView, block: Block | null, color = '#ffcc00') {
  const value = block && { from: block.start, to: block.end, color };
  view.dispatch({ effects: setHighlight.of(value) });
  if (block) view.dispatch({ effects: EditorView.scrollIntoView(block.start, { y: 'nearest' }) });
}
