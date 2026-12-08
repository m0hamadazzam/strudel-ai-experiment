import type { Hunk } from '../agent/diff';

const MAX_PREVIEW_LINES = 40;

export const stripBold = (text?: string) => (text ? text.replace(/\*\*/g, '') : '');

export function formatTokens(n?: number | null) {
  if (typeof n !== 'number' || Number.isNaN(n)) return '0';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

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
