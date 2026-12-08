import { EditorState } from '@codemirror/state';
import { describe, expect, it } from 'vitest';
import {
  acceptPatchReviewHunk,
  getPatchReviewHunks,
  getPreviewCodeWithPendingHunks,
  rejectPatchReviewHunk,
  setPatchReviewHunks,
} from './commands.mjs';
import { patchReviewField } from './field.mjs';

const fakeView = (doc) => {
  const view = { state: EditorState.create({ doc, extensions: [patchReviewField] }) };
  view.dispatch = (spec) => (view.state = view.state.update(spec).state);
  return view;
};

const hunk = (id, start, end, oldText, newText) => ({ id, op: 'replace', start, end, oldText, newText });

describe('patch review', () => {
  const doc = 's("bd sd")\nnote("c e")';

  it('previews pending hunks without touching the document', () => {
    const view = fakeView(doc);
    setPatchReviewHunks(view, [hunk('a', 3, 8, 'bd sd', 'bd hh'), hunk('b', 17, 20, 'c e', 'c g')]);
    expect(getPreviewCodeWithPendingHunks(view)).toBe('s("bd hh")\nnote("c g")');
    expect(view.state.doc.toString()).toBe(doc);
  });

  it('accepts a hunk and remaps the offsets of later ones', () => {
    const view = fakeView(doc);
    setPatchReviewHunks(view, [hunk('a', 3, 8, 'bd sd', 'bd sd hh cp'), hunk('b', 17, 20, 'c e', 'c g')]);
    expect(acceptPatchReviewHunk(view, 'a')).toBe(true);
    expect(acceptPatchReviewHunk(view, 'b')).toBe(true);
    expect(view.state.doc.toString()).toBe('s("bd sd hh cp")\nnote("c g")');
    expect(getPatchReviewHunks(view).map((h) => h.status)).toEqual(['accepted', 'accepted']);
    expect(getPreviewCodeWithPendingHunks(view)).toBe(null);
  });

  it('refuses a hunk whose original text was edited', () => {
    const view = fakeView(doc);
    setPatchReviewHunks(view, [hunk('a', 3, 8, 'bd sd', 'bd hh')]);
    view.dispatch({ changes: { from: 3, to: 5, insert: 'xx' } });
    expect(acceptPatchReviewHunk(view, 'a')).toBe(false);
  });

  it('rejects a hunk once and leaves the document alone', () => {
    const view = fakeView(doc);
    setPatchReviewHunks(view, [hunk('a', 3, 8, 'bd sd', 'bd hh')]);
    expect(rejectPatchReviewHunk(view, 'a')).toBe(true);
    expect(rejectPatchReviewHunk(view, 'a')).toBe(false);
    expect(view.state.doc.toString()).toBe(doc);
  });
});
