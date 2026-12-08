import type { Hunk } from './diff';

// The parts of StrudelMirror the copilot uses.
export interface CopilotEditor {
  code: string;
  editor?: { focus: () => void };
  evaluate?: () => void;
  setPatchReview?: (hunks: Hunk[]) => void;
  clearPatchReview?: () => void;
  getCodeWithPendingChanges?: () => string;
  acceptPatchHunk: (id: string) => boolean;
  rejectPatchHunk: (id: string) => boolean;
}

export type EditorRef = { current: CopilotEditor | null | undefined } | undefined;
