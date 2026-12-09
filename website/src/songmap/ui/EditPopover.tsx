import { useStore } from '@nanostores/react';
import { useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react';
import { blockForLayer } from '../editor';
import { maskEdit, readMask } from '../rewrite';
import type { GetEditor, MapEditor } from './types';
import { pendingEdit, type PendingEdit } from './store';
import './popover.css';

const CONTEXT = 28;
const WORD = /[\w!@]/;

function split(before: string, after: string) {
  let start = 0;
  while (start < before.length && before[start] === after[start]) start++;
  while (start > 0 && WORD.test(before[start - 1])) start--;
  let end = 0;
  while (end < before.length - start && before.at(-1 - end) === after.at(-1 - end)) end++;
  while (end > 0 && WORD.test(before.at(-end)!)) end--;
  const from = Math.max(0, start - CONTEXT);
  const lead = (from > 0 ? '…' : '') + before.slice(from, start);
  const tail = (text: string) =>
    text.slice(text.length - end, text.length - end + CONTEXT) + (end > CONTEXT ? '…' : '');
  return {
    old: [lead, before.slice(start, before.length - end), tail(before)],
    next: [lead, after.slice(start, after.length - end), tail(after)],
  };
}

function editNow(view: MapEditor['editor'], pending: PendingEdit) {
  const code = view.state.doc.toString();
  if (code === pending.code) return pending.edit;
  const block = blockForLayer(code, pending.layer);
  const mask = block && readMask(code, block, pending.bits.length);
  return mask && 'bits' in mask ? maskEdit(code, block!, mask, pending.bits) : null;
}

function apply(editor: MapEditor | undefined, pending: PendingEdit) {
  pendingEdit.set(null);
  const edit = editor && editNow(editor.editor, pending);
  if (!editor || !edit) return;
  editor.editor.dispatch({
    changes: { from: edit.from, to: edit.to, insert: edit.insert },
    userEvent: 'input.songmap',
  });
  editor.evaluate(editor.repl.scheduler.started);
}

const Line = ({ sign, parts }: { sign: string; parts: string[] }) => (
  <div className={`songmap-diff-line songmap-diff-${sign === '-' ? 'old' : 'new'}`}>
    <span className="songmap-diff-sign">{sign}</span>
    {parts[0]}
    <mark>{parts[1]}</mark>
    {parts[2]}
  </div>
);

export default function EditPopover({ editor }: { editor: GetEditor }) {
  const pending = useStore(pendingEdit);
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node || !pending) return;
    const panel = node.parentElement!.getBoundingClientRect();
    const left = pending.x - panel.left - node.offsetWidth / 2;
    node.style.left = `${Math.max(8, Math.min(left, panel.width - node.offsetWidth - 8))}px`;
  }, [pending]);
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (!pending || (e.key !== 'Enter' && e.key !== 'Escape')) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Enter') apply(editor(), pending);
    else pendingEdit.set(null);
  });
  useEffect(() => {
    if (!pending) return;
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [pending]);
  if (!pending) return null;

  const { old, next } = split(pending.edit.before, pending.edit.after);
  return (
    <div role="dialog" aria-label={`Change $${pending.name}`} className="songmap-popover" ref={ref}>
      <div className="songmap-popover-title">
        <span style={{ color: pending.color }}>${pending.name}</span> · line {pending.edit.line}
      </div>
      <Line sign="-" parts={old} />
      <Line sign="+" parts={next} />
      <div className="songmap-popover-actions">
        <button onClick={() => pendingEdit.set(null)}>
          Cancel <kbd>esc</kbd>
        </button>
        <button className="songmap-apply" onClick={() => apply(editor(), pending)}>
          Apply <kbd>⏎</kbd>
        </button>
      </div>
    </div>
  );
}
