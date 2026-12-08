import type { Hunk } from '../agent/diff';
import type { AgentMessage } from '../agent/turn';

const MAX_PREVIEW_LINES = 40;

export const stripBold = (text?: string) => (text ? text.replace(/\*\*/g, '') : '');

export function formatTokens(n?: number | null) {
  if (typeof n !== 'number' || Number.isNaN(n)) return '0';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

// Server errors arrive as the raw response body; show its `error` field when it is JSON.
export function errorText(error: Error) {
  try {
    return JSON.parse(error.message).error || error.message;
  } catch {
    return error.message || 'Something went wrong.';
  }
}

export const partsText = (message: AgentMessage, type: 'text' | 'reasoning') =>
  message.parts.flatMap((p) => (p.type === type ? [p.text] : [])).join(type === 'text' ? '' : '\n');

const splitLines = (text: string) => {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  if (lines.at(-1) === '') lines.pop();
  return text ? lines : [];
};

export function buildHunkPreview(hunk: Pick<Hunk, 'oldText' | 'newText'>) {
  const removed = splitLines(hunk.oldText);
  const added = splitLines(hunk.newText);
  const lines = [
    ...removed.slice(0, MAX_PREVIEW_LINES).map((text) => ({ type: 'remove' as const, text })),
    ...added.slice(0, MAX_PREVIEW_LINES).map((text) => ({ type: 'add' as const, text })),
  ];
  return { lines, truncated: removed.length > MAX_PREVIEW_LINES || added.length > MAX_PREVIEW_LINES };
}

export const lineStats = (hunks: Hunk[]) => ({
  added: hunks.reduce((n, h) => n + splitLines(h.newText).length, 0),
  removed: hunks.reduce((n, h) => n + splitLines(h.oldText).length, 0),
});
