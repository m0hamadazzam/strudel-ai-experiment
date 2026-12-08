import { StateEffect, StateField } from '@codemirror/state';

export const PENDING = 'pending';
export const ACCEPTED = 'accepted';
export const REJECTED = 'rejected';

export const setHunksEffect = StateEffect.define();
export const setHunkStatusEffect = StateEffect.define();

const normalizeHunk = (hunk) => ({
  id: String(hunk.id),
  op: hunk.op || 'replace',
  start: Number(hunk.start) || 0,
  end: Number(hunk.end) || 0,
  oldText: hunk.oldText || '',
  newText: hunk.newText || '',
  status: hunk.status || PENDING,
});

const mapHunk = (hunk, changes) => ({
  ...hunk,
  start: changes.mapPos(hunk.start, 1),
  end: changes.mapPos(hunk.end, -1),
});

export const patchReviewField = StateField.define({
  create: () => [],
  update(hunks, tr) {
    let next = tr.docChanged ? hunks.map((hunk) => mapHunk(hunk, tr.changes)) : hunks;
    for (const effect of tr.effects) {
      if (effect.is(setHunksEffect)) next = effect.value.map(normalizeHunk);
      if (effect.is(setHunkStatusEffect)) {
        const { id, status } = effect.value;
        next = next.map((hunk) => (hunk.id === id ? { ...hunk, status } : hunk));
      }
    }
    return next;
  },
});

export const pendingHunks = (state) =>
  (state.field(patchReviewField, false) ?? []).filter((hunk) => hunk.status === PENDING);
