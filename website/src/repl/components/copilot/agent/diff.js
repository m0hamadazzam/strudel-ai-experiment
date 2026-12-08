import { diffLines } from 'diff';

/**
 * Builds line-based review hunks that turn `base` into `target`.
 * Offsets are character indices into `base`, as the editor's patch review
 * (packages/codemirror/patchReview.mjs) expects. A removal directly followed
 * by an addition becomes one "replace" hunk.
 *
 * @returns {Array<{ id: string, op: 'insert'|'delete'|'replace', start: number, end: number, oldText: string, newText: string, status: 'pending' }>}
 */
export function buildHunks(base, target, idPrefix) {
  if (base === target) return [];
  const parts = diffLines(base, target);
  const hunks = [];
  let offset = 0;
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    if (!part.added && !part.removed) {
      offset += part.value.length;
      continue;
    }
    let oldText = '';
    let newText = '';
    if (part.removed) {
      oldText = part.value;
      if (parts[i + 1]?.added) {
        newText = parts[i + 1].value;
        i += 1;
      }
    } else {
      newText = part.value;
    }
    const op = oldText && newText ? 'replace' : oldText ? 'delete' : 'insert';
    hunks.push({
      id: `${idPrefix}-hunk-${hunks.length + 1}`,
      op,
      start: offset,
      end: offset + oldText.length,
      oldText,
      newText,
      status: 'pending',
    });
    offset += oldText.length;
  }
  return hunks;
}

/** Apply hunks to `base` (used to verify that hunks rebuild the target exactly). */
export function applyHunks(base, hunks) {
  let out = '';
  let cursor = 0;
  for (const h of [...hunks].sort((a, b) => a.start - b.start)) {
    out += base.slice(cursor, h.start) + h.newText;
    cursor = h.end;
  }
  return out + base.slice(cursor);
}
