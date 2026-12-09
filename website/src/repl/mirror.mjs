import { StateEffect } from '@codemirror/state';
import { StrudelMirror } from '@strudel/codemirror';
import {
  acceptPatchReviewHunk,
  clearPatchReviewHunks,
  getPatchReviewHunks,
  getPreviewCodeWithPendingHunks,
  patchReviewExtension,
  rejectPatchReviewHunk,
  setPatchReviewHunks,
} from './components/copilot/review/index.mjs';
import { formHooks } from '@studio/arrange';
import '../score/autobuild';
import { songMapEditorExtension } from '../songmap/editor';
import { createQuantizer } from '../songmap/quantize';
import { songMapHooks } from '../songmap/session';

// StrudelMirror plus our editor features, so the Strudel packages stay untouched.
export class Mirror extends StrudelMirror {
  constructor(options) {
    const self = {};
    const quantize = createQuantizer(() => self.mirror?.repl.scheduler);
    super({
      ...options,
      editPattern: (pattern) => quantize(options.editPattern?.(pattern) ?? pattern),
      beforeEval: async (bag) => {
        const result = await options.beforeEval?.(bag);
        formHooks.beforeEval();
        songMapHooks.beforeEval();
        return result;
      },
      afterEval: (bag) => {
        options.afterEval?.(bag);
        formHooks.afterEval();
        songMapHooks.afterEval(bag.code, bag.pattern);
      },
      onEvalError: (error) => {
        options.onEvalError?.(error);
        formHooks.onEvalError();
        songMapHooks.onEvalError(error);
      },
    });
    self.mirror = this;
    this.addExtension([patchReviewExtension, songMapEditorExtension]);
  }
  addExtension(extension) {
    this.editor.dispatch({ effects: StateEffect.appendConfig.of(extension) });
  }
  async evaluate(autostart = true) {
    this.flash();
    await this.repl.evaluate(this.getCodeWithPendingChanges(), autostart);
  }
  getCodeWithPendingChanges() {
    return getPreviewCodeWithPendingHunks(this.editor) ?? this.code;
  }
  setPatchReview(hunks) {
    setPatchReviewHunks(this.editor, hunks);
  }
  clearPatchReview() {
    clearPatchReviewHunks(this.editor);
  }
  getPatchReviewHunks() {
    return getPatchReviewHunks(this.editor);
  }
  acceptPatchHunk(hunkId) {
    return acceptPatchReviewHunk(this.editor, hunkId);
  }
  rejectPatchHunk(hunkId) {
    return rejectPatchReviewHunk(this.editor, hunkId);
  }
}
