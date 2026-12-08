// The agent edits a working copy; the diff against `base` is what the user reviews.
export interface Workspace {
  base: string;
  code: string;
}

export interface EditInput {
  old_string: string;
  new_string: string;
  replace_all?: boolean;
}

export type EditResult = { ok: true; code: string; replaced: number } | { ok: false; error: string };

export const createWorkspace = (base: string): Workspace => ({ base, code: base });

const countOccurrences = (haystack: string, needle: string) => haystack.split(needle).length - 1;

export function applyEdit(code: string, { old_string, new_string, replace_all }: EditInput): EditResult {
  if (old_string === new_string) return { ok: false, error: 'old_string and new_string are the same.' };
  const count = countOccurrences(code, old_string);
  if (count === 0) {
    return {
      ok: false,
      error:
        'old_string was not found in the current code. Copy it exactly from <editor_code> (without the line-number prefix).',
    };
  }
  if (count > 1 && !replace_all) {
    return {
      ok: false,
      error: `old_string appears ${count} times. Add more surrounding text to make it unique, or set replace_all.`,
    };
  }
  const next = replace_all ? code.split(old_string).join(new_string) : code.replace(old_string, () => new_string);
  return { ok: true, code: next, replaced: replace_all ? count : 1 };
}
