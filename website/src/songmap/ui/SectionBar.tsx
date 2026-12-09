import { useStore } from '@nanostores/react';
import type { Form } from '@studio/arrange';
import { useRef, useState, type KeyboardEvent } from 'react';
import { editorCursor } from '../editor';
import {
  duplicatePart,
  findForm,
  formatForm,
  formEdit,
  isSectionName,
  removePart,
  renamePart,
  type FormPart,
  type FormSource,
} from '../sections';
import { applyEdit } from './applyEdit';
import { Borders, Segment } from './SectionParts';
import type { GetEditor } from './types';

type Props = { form: Form; cellWidth: number; nameWidth: number; editor: GetEditor; onSeek?: (cycle: number) => void };

const runtimeParts = (form: Form) => form.sections.map(({ name, start, end }) => ({ name, cycles: end - start }));
const startsOf = (parts: FormPart[]) => parts.map((_, i) => parts.slice(0, i).reduce((sum, p) => sum + p.cycles, 0));

// The form as written in the code: the source of truth for edits, even before the next evaluation.
function useEditableForm() {
  const { code } = useStore(editorCursor);
  return findForm(code);
}

function useCommit(editor: GetEditor, source: FormSource | null) {
  return (next: FormPart[]) => {
    const mirror = editor();
    if (!mirror || !source || formatForm(next) === formatForm(source.parts)) return;
    applyEdit(mirror, formEdit(source, next));
  };
}

function keyAction(e: KeyboardEvent, editable: boolean) {
  if (e.key === 'ArrowLeft') return 'prev';
  if (e.key === 'ArrowRight') return 'next';
  if (!editable) return null;
  if (e.key === 'Enter' || e.key === 'F2') return 'rename';
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') return 'duplicate';
  return e.key === 'Delete' || e.key === 'Backspace' ? 'remove' : null;
}

export default function SectionBar({ form, cellWidth, nameWidth, editor, onSeek }: Props) {
  const source = useEditableForm();
  const commit = useCommit(editor, source);
  const [preview, setPreview] = useState<FormPart[] | null>(null);
  const [renaming, setRenaming] = useState<number | null>(null);
  const track = useRef<HTMLDivElement>(null);
  const saved = source?.parts ?? runtimeParts(form);
  const parts = preview ?? saved;
  const starts = startsOf(parts);

  const onKey = (index: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const action = keyAction(e, !!source);
    if (!action) return;
    e.preventDefault();
    e.stopPropagation();
    const segments = track.current?.querySelectorAll<HTMLElement>('.songmap-section');
    if (action === 'prev' || action === 'next') segments?.[index + (action === 'prev' ? -1 : 1)]?.focus();
    else if (action === 'rename') setRenaming(index);
    else commit(action === 'duplicate' ? duplicatePart(saved, index) : removePart(saved, index));
  };
  const onRename = (index: number) => (name: string | null) => {
    if (name === '') return setRenaming(index);
    setRenaming(null);
    if (name && isSectionName(name)) commit(renamePart(saved, index, name));
  };

  return (
    <div className="songmap-sections" role="group" aria-label="Song sections">
      <div className="songmap-corner" style={{ width: nameWidth }} title="Sections from form() in your code">
        form
      </div>
      <div ref={track} className="songmap-section-track" style={{ width: form.length * cellWidth }}>
        {parts.map((part, index) => (
          <Segment
            key={index}
            part={part}
            start={starts[index]}
            cellWidth={cellWidth}
            editable={!!source}
            renaming={renaming === index}
            onKey={onKey(index)}
            onRename={onRename(index)}
            onSeek={onSeek}
          />
        ))}
        {source && (
          <Borders
            parts={saved}
            starts={starts}
            cellWidth={cellWidth}
            track={track}
            onPreview={setPreview}
            commit={commit}
          />
        )}
      </div>
    </div>
  );
}
