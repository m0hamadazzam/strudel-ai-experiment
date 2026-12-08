import { soundMap } from '@strudel/webaudio';
import { checkCode } from './checkCode';
import { applyEdit } from './workspace';

export const BROWSER_TOOLS = new Set(['edit_code', 'write_code', 'check_code', 'list_sounds']);

const MAX_SOUNDS = 120;

const pick = ({ kind, message, line, column, name }) => ({ kind, message, line, column, name });

const formatCheck = (code) => {
  const { ok, errors, warnings, soundsLoaded, scopeLoaded } = checkCode(code);
  const out = { ok, problems: errors.map(pick) };
  if (warnings.length) {
    out.soundWarnings = warnings.map(pick);
    out.soundHint =
      'These sounds are not loaded right now. If unsure, verify with list_sounds; valid names loaded by samples(...) in the code are fine.';
  }
  // Tell the model which checks were skipped, so it does not read "ok" as "names verified".
  const skipped = [];
  if (soundsLoaded === false) skipped.push('sound names (no sounds loaded yet)');
  if (scopeLoaded === false) skipped.push('method names (Strudel not loaded yet)');
  if (skipped.length) out.notChecked = skipped;
  return out;
};

/** Short window of the new code around the edit, so the model sees the result without the whole file. */
const snippetAround = (code, needle) => {
  const index = needle ? code.indexOf(needle) : -1;
  const lines = code.split('\n');
  if (index === -1) return undefined;
  const startLine = code.slice(0, index).split('\n').length;
  const endLine = startLine + needle.split('\n').length - 1;
  const from = Math.max(1, startLine - 2);
  const to = Math.min(lines.length, endLine + 2);
  return lines
    .slice(from - 1, to)
    .map((l, i) => `${String(from + i).padStart(4)}| ${l}`)
    .join('\n');
};

function listSounds(query) {
  const all = Object.entries(soundMap.get() || {}).filter(([name]) => !name.startsWith('_'));
  if (all.length === 0) {
    return {
      loaded: false,
      note: 'No sounds are loaded yet. Use the default drum names (bd, sd, hh, ...) and basic synths (sine, square, sawtooth, triangle).',
    };
  }
  const q = (query || '').toLowerCase().trim();
  const matches = q ? all.filter(([name]) => name.toLowerCase().includes(q)) : all;
  const describe = ([name, { data }]) => {
    const count = Array.isArray(data?.samples)
      ? data.samples.length
      : data?.samples
        ? Object.keys(data.samples).length
        : undefined;
    return count > 1 ? `${name} (${count} variants, pick with :n)` : name;
  };
  if (!q) {
    // Without a query, summarize: banks of drum machines, and plain names for the rest.
    const banks = new Set();
    const other = [];
    for (const entry of matches) {
      const [name, { data }] = entry;
      if (data?.tag === 'drum-machines' && name.includes('_')) banks.add(name.slice(0, name.indexOf('_')));
      else other.push(entry);
    }
    return {
      loaded: true,
      total: all.length,
      drumMachineBanks: [...banks].sort(),
      howToUseBanks: 's("bd sd").bank("RolandTR909")',
      sounds: other.slice(0, MAX_SOUNDS).map(describe),
      truncated: other.length > MAX_SOUNDS,
      tip: 'Call list_sounds with a query to search all sounds.',
    };
  }
  return {
    loaded: true,
    query: q,
    matches: matches.slice(0, MAX_SOUNDS).map(describe),
    truncated: matches.length > MAX_SOUNDS,
  };
}

/**
 * True when a tool call can end the turn without another model round trip:
 * the model gave its final reply with the edit and the resulting code checks clean.
 */
export function endsTurn(name, input, output) {
  if (name !== 'edit_code' && name !== 'write_code') return false;
  return (
    !!input?.final_reply?.trim() && output?.ok === true && output.check?.ok === true && !output.check.soundWarnings
  );
}

/**
 * Runs one browser tool call against the turn's workspace.
 * Returns the tool output (sent back to the model). Throws on unknown tools.
 */
export function runBrowserTool(name, input, workspace) {
  switch (name) {
    case 'edit_code': {
      const result = applyEdit(workspace.code, input);
      if (!result.ok) return { ok: false, error: result.error };
      workspace.code = result.code;
      return {
        ok: true,
        replaced: result.replaced,
        check: formatCheck(workspace.code),
        snippet: snippetAround(workspace.code, input.new_string),
      };
    }
    case 'write_code': {
      workspace.code = input.code;
      return { ok: true, check: formatCheck(workspace.code) };
    }
    case 'check_code':
      return formatCheck(workspace.code);
    case 'list_sounds':
      return listSounds(input?.query);
    default:
      throw new Error(`Unknown browser tool: ${name}`);
  }
}
