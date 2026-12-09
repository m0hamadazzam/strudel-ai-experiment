import type { CodeEdit } from '../sections';
import type { MapEditor } from './types';

// One transaction, so Ctrl+Z undoes a map edit in one step; re-evaluates only while playing.
export function applyEdit(editor: MapEditor, edit: CodeEdit) {
  editor.editor.dispatch({ changes: edit, userEvent: 'input.songmap' });
  editor.evaluate(editor.repl.scheduler.started);
}
