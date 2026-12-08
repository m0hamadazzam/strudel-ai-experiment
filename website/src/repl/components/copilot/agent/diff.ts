import { diffLines } from 'diff';

export type HunkStatus = 'pending' | 'accepted' | 'rejected';

export interface Hunk {
  id: string;
  op: 'insert' | 'delete' | 'replace';
  start: number;
  end: number;
  oldText: string;
  newText: string;
  status: HunkStatus;
}

type Change = { value: string; added?: boolean; removed?: boolean };

// A removal directly followed by an addition becomes one replace.
function changeAt(parts: Change[], i: number) {
  const part = parts[i];
  if (part.added) return { oldText: '', newText: part.value, used: 1 };
  const next = parts[i + 1];
  return next?.added
    ? { oldText: part.value, newText: next.value, used: 2 }
    : { oldText: part.value, newText: '', used: 1 };
}

const opOf = (oldText: string, newText: string): Hunk['op'] =>
  oldText && newText ? 'replace' : oldText ? 'delete' : 'insert';

// Offsets index into `base`, as packages/codemirror/patchReview expects.
export function buildHunks(base: string, target: string, idPrefix: string): Hunk[] {
  const parts: Change[] = base === target ? [] : diffLines(base, target);
  const hunks: Hunk[] = [];
  let offset = 0;
  for (let i = 0; i < parts.length;) {
    if (!parts[i].added && !parts[i].removed) {
      offset += parts[i++].value.length;
      continue;
    }
    const { oldText, newText, used } = changeAt(parts, i);
    i += used;
    const id = `${idPrefix}-hunk-${hunks.length + 1}`;
    hunks.push({
      id,
      op: opOf(oldText, newText),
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

export function applyHunks(base: string, hunks: Hunk[]) {
  let out = '';
  let cursor = 0;
  for (const h of [...hunks].sort((a, b) => a.start - b.start)) {
    out += base.slice(cursor, h.start) + h.newText;
    cursor = h.end;
  }
  return out + base.slice(cursor);
}

export function summarizeHunks(hunks: Hunk[]) {
  const summary = { pending: 0, accepted: 0, rejected: 0 };
  for (const hunk of hunks) summary[hunk.status] += 1;
  return summary;
}
