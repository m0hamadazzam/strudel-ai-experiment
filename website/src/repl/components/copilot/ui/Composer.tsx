import { ArrowUpIcon, StopIcon } from '@heroicons/react/16/solid';
import type { KeyboardEvent, Ref } from 'react';
import { useState } from 'react';

const MAX_HEIGHT = 160;

interface Props {
  ref: Ref<HTMLTextAreaElement>;
  isBusy: boolean;
  compact: boolean;
  onSend: (text: string) => void;
  onStop: () => void;
}

const fit = (el: HTMLTextAreaElement) => {
  el.style.height = 'auto';
  el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT)}px`;
};

export default function Composer({ ref, isBusy, compact, onSend, onStop }: Props) {
  const [text, setText] = useState('');
  const canSend = !isBusy && !!text.trim();

  const send = (el: HTMLTextAreaElement | null) => {
    if (!canSend) return;
    onSend(text.trimEnd());
    setText('');
    if (el) requestAnimationFrame(() => fit(el));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    send(e.currentTarget);
  };

  const button = 'absolute right-2 bottom-2 grid h-8 w-8 place-items-center rounded-full transition-opacity';
  return (
    <form
      className="relative"
      onSubmit={(e) => {
        e.preventDefault();
        send(e.currentTarget.querySelector('textarea'));
      }}
    >
      <textarea
        ref={ref}
        value={text}
        rows={1}
        aria-label="Message the copilot"
        placeholder={compact ? 'Describe…' : 'Describe a pattern, sound or change'}
        onChange={(e) => {
          setText(e.target.value);
          fit(e.target);
        }}
        onKeyDown={onKeyDown}
        className="block max-h-40 w-full resize-none rounded-2xl border border-muted bg-lineHighlight px-4 py-3 pr-12 text-sm text-foreground outline-none placeholder:text-foreground/40 focus:border-foreground/40"
      />
      {isBusy ? (
        <button
          type="button"
          onClick={onStop}
          aria-label="Stop"
          title="Stop"
          className={`${button} bg-foreground text-background`}
        >
          <StopIcon className="h-4 w-4" />
        </button>
      ) : (
        <button
          type="submit"
          disabled={!canSend}
          aria-label="Send"
          title="Send (Enter)"
          className={`${button} bg-foreground text-background disabled:cursor-not-allowed disabled:opacity-30`}
        >
          <ArrowUpIcon className="h-4 w-4" />
        </button>
      )}
    </form>
  );
}
