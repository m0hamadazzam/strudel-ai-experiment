/**
 * The agent's working copy of the editor code for one turn.
 *
 * Edits from the agent land here, not in the editor. When the turn ends, the
 * difference between `base` (the editor code when the turn started) and
 * `code` is shown to the user as reviewable diff hunks. This lets the agent
 * edit and re-check freely without touching the user's song.
 */
export function createWorkspace(base) {
  return { base, code: base };
}

const countOccurrences = (haystack, needle) => {
  let count = 0;
  let index = haystack.indexOf(needle);
  while (index !== -1) {
    count += 1;
    index = haystack.indexOf(needle, index + needle.length);
  }
  return count;
};

/**
 * Exact find-and-replace edit. Fails loudly (with a
 * reason the model can act on) instead of guessing.
 *
 * @returns {{ ok: true, code: string, replaced: number } | { ok: false, error: string }}
 */
export function applyEdit(code, { old_string, new_string, replace_all }) {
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
