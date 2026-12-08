import { ACCEPTED, pendingHunks, patchReviewField, REJECTED, setHunksEffect, setHunkStatusEffect } from './field.mjs';

export const PATCH_ACTION_EVENT = 'strudel-ai-patch-hunk-action';

export function setPatchReviewHunks(view, hunks) {
  view.dispatch({ effects: setHunksEffect.of(hunks ?? []) });
}

export function clearPatchReviewHunks(view) {
  setPatchReviewHunks(view, []);
}

export function getPatchReviewHunks(view) {
  return view.state.field(patchReviewField, false) ?? [];
}

// The document with pending hunks applied, so Play can run proposed changes before they are accepted.
export function getPreviewCodeWithPendingHunks(view) {
  const pending = pendingHunks(view.state);
  if (pending.length === 0) return null;
  let code = view.state.doc.toString();
  for (const hunk of pending.sort((a, b) => b.start - a.start)) {
    code = code.slice(0, hunk.start) + hunk.newText + code.slice(hunk.end);
  }
  return code;
}

const findPending = (view, hunkId) => pendingHunks(view.state).find((hunk) => hunk.id === hunkId);

export function acceptPatchReviewHunk(view, hunkId) {
  const hunk = findPending(view, hunkId);
  if (!hunk || view.state.doc.sliceString(hunk.start, hunk.end) !== hunk.oldText) return false;
  view.dispatch({
    changes: { from: hunk.start, to: hunk.end, insert: hunk.newText },
    effects: setHunkStatusEffect.of({ id: hunkId, status: ACCEPTED }),
  });
  return true;
}

export function rejectPatchReviewHunk(view, hunkId) {
  if (!findPending(view, hunkId)) return false;
  view.dispatch({ effects: setHunkStatusEffect.of({ id: hunkId, status: REJECTED }) });
  return true;
}

export function decidePatchHunk(view, hunkId, action) {
  const applied = action === 'accept' ? acceptPatchReviewHunk(view, hunkId) : rejectPatchReviewHunk(view, hunkId);
  if (typeof window !== 'undefined') {
    const detail = { hunkId, action, applied, source: 'editor' };
    window.dispatchEvent(new CustomEvent(PATCH_ACTION_EVENT, { detail }));
  }
  return applied;
}
