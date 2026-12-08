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

// StrudelMirror plus our editor features, so the Strudel packages stay untouched.
export class Mirror extends StrudelMirror {
  constructor(options) {
    super(options);
    this.addExtension(patchReviewExtension);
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
