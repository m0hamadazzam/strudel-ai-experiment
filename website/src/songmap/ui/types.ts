import type { EditorView } from '@codemirror/view';
import type { Clock } from '../clock';

export type MapEditor = {
  editor: EditorView;
  repl: { scheduler: Clock };
  setCode(code: string): void;
  evaluate(autostart?: boolean): Promise<void>;
};

export type GetEditor = () => MapEditor | undefined;
