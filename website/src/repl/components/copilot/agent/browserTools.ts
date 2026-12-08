import type { BrowserTool } from '../../../../agent/contract';
import { checkCode } from '../check/checkCode';
import type { CheckError } from '../check/types';
import { listSounds } from './sounds';
import { applyEdit, type EditInput, type Workspace } from './workspace';

const pick = ({ kind, message, line, column, name }: CheckError) => ({ kind, message, line, column, name });

export function formatCheck(code: string) {
  const { ok, errors, warnings, soundsLoaded, scopeLoaded } = checkCode(code);
  const skipped = [
    soundsLoaded ? null : 'sound names (no sounds loaded yet)',
    scopeLoaded ? null : 'method names (Strudel not loaded yet)',
  ].filter(Boolean);
  return {
    ok,
    problems: errors.map(pick),
    ...(warnings.length > 0 && {
      soundWarnings: warnings.map(pick),
      soundHint:
        'These sounds are not loaded right now. If unsure, verify with list_sounds; valid names loaded by samples(...) in the code are fine.',
    }),
    // So the model does not read "ok" as "names verified".
    ...(skipped.length > 0 && { notChecked: skipped }),
  };
}

export type CheckOutput = ReturnType<typeof formatCheck>;

// A short numbered window around the edit, so the model sees the result without the whole file.
function snippetAround(code: string, needle: string) {
  const index = needle ? code.indexOf(needle) : -1;
  if (index === -1) return undefined;
  const lines = code.split('\n');
  const startLine = code.slice(0, index).split('\n').length;
  const from = Math.max(1, startLine - 2);
  const to = Math.min(lines.length, startLine + needle.split('\n').length + 1);
  return lines
    .slice(from - 1, to)
    .map((line, i) => `${String(from + i).padStart(4)}| ${line}`)
    .join('\n');
}

export type ToolInput = Partial<EditInput> & { code?: string; query?: string; final_reply?: string };

export function runBrowserTool(name: BrowserTool, input: ToolInput, workspace: Workspace) {
  switch (name) {
    case 'edit_code': {
      const result = applyEdit(workspace.code, input as EditInput);
      if (!result.ok) return { ok: false, error: result.error };
      workspace.code = result.code;
      const check = formatCheck(workspace.code);
      return {
        ok: true,
        replaced: result.replaced,
        check,
        snippet: snippetAround(workspace.code, input.new_string ?? ''),
      };
    }
    case 'write_code':
      workspace.code = input.code ?? '';
      return { ok: true, check: formatCheck(workspace.code) };
    case 'check_code':
      return formatCheck(workspace.code);
    case 'list_sounds':
      return listSounds(input.query);
  }
}
