import { PATCH_ACTION_EVENT } from '@strudel/codemirror';
import { useEffect, useRef, useState } from 'react';
import type { Usage } from '../../../../agent/contract';
import type { Hunk, HunkStatus } from './diff';
import type { EditorRef } from './editor';

export type Decision = 'accept' | 'reject';

export interface Review {
  hunks: Hunk[];
  usage?: Usage;
  note?: string;
  superseded?: boolean;
}

const STATUS: Record<Decision, HunkStatus> = { accept: 'accepted', reject: 'rejected' };

const withStatus = (review: Review | undefined, hunkId: string, status: HunkStatus) =>
  review && {
    ...review,
    hunks: review.hunks.map((h) => (h.id === hunkId && h.status === 'pending' ? { ...h, status } : h)),
  };

const hasPending = (review?: Review) => !!review?.hunks.some((h) => h.status === 'pending');

export function useReviews(editorRef: EditorRef) {
  const [reviews, setReviews] = useState<Record<string, Review>>({});
  const [shownId, setShownId] = useState<string | null>(null);
  const activeReviewId = shownId && hasPending(reviews[shownId]) ? shownId : null;
  const activeRef = useRef(activeReviewId);
  useEffect(() => {
    activeRef.current = activeReviewId;
  }, [activeReviewId]);

  const editor = () => editorRef?.current;
  const mark = (id: string, hunkId: string, decision: Decision) =>
    setReviews((prev) => ({ ...prev, [id]: withStatus(prev[id], hunkId, STATUS[decision])! }));

  const addReview = (id: string, review: Review) => {
    setReviews((prev) => ({ ...prev, [id]: review }));
    if (!review.hunks.length) return;
    editor()?.setPatchReview?.(review.hunks);
    setShownId(id);
  };

  const decideHunk = (id: string, hunkId: string, decision: Decision) => {
    const ed = editor();
    if (id !== activeRef.current || !ed) return;
    const ok = decision === 'accept' ? ed.acceptPatchHunk(hunkId) : ed.rejectPatchHunk(hunkId);
    if (ok) mark(id, hunkId, decision);
  };

  // Document order: each accept shifts later offsets, which the editor remaps.
  const decideAll = (id: string, decision: Decision) => {
    const pending = (reviews[id]?.hunks ?? []).filter((h) => h.status === 'pending').sort((a, b) => a.start - b.start);
    pending.forEach((h) => decideHunk(id, h.id, decision));
  };

  const supersede = () => {
    const id = activeRef.current;
    editor()?.clearPatchReview?.();
    setShownId(null);
    if (id) setReviews((prev) => ({ ...prev, [id]: { ...prev[id], superseded: true } }));
  };

  const reset = () => {
    supersede();
    setReviews({});
  };

  useEffect(() => {
    const onEditorAction = (event: Event) => {
      const { source, hunkId, action, applied } = (event as CustomEvent).detail ?? {};
      const id = activeRef.current;
      if (source === 'editor' && hunkId && id && (action !== 'accept' || applied)) mark(id, hunkId, action);
    };
    window.addEventListener(PATCH_ACTION_EVENT, onEditorAction);
    return () => window.removeEventListener(PATCH_ACTION_EVENT, onEditorAction);
  }, []);

  useEffect(() => () => editorRef?.current?.clearPatchReview?.(), [editorRef]);

  return { reviews, activeReviewId, addReview, decideHunk, decideAll, supersede, reset };
}
