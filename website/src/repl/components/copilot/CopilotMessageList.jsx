import { Fragment, useEffect, useRef } from 'react';
import CopilotThinkingIndicator from './CopilotThinkingIndicator';
import ReviewCard from './ReviewCard';
import ToolActivity from './ToolActivity';
import { endsTurn } from './agent/browserTools';

const EMPTY_HINTS = ['Add a simple drum pattern', 'Create a dancy techno beat', 'Do something experimental'];

function EmptyState({ onPick }) {
  return (
    <div className="flex-1 flex items-center justify-center min-h-[10rem] px-4">
      <div className="w-full max-w-[85%] rounded-xl border border-white/10 bg-white/[0.03] px-5 py-6 text-left space-y-4">
        <div className="space-y-1">
          <p className="font-bold mb-4" style={{ color: 'var(--variable, #c792ea)' }}>
            Let&apos;s get it started 🔊
          </p>
          <p className="text-foreground/60 text-sm">Describe a pattern, an effect, or an idea. Try:</p>
        </div>
        <div className="flex flex-col gap-2 pt-1">
          {EMPTY_HINTS.map((hint) => (
            <button
              key={hint}
              onClick={() => onPick(hint)}
              className="w-full rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-foreground/70 text-center hover:bg-white/10"
            >
              {hint}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Server errors arrive as the raw response body; show the `error` field when it is JSON. */
const errorText = (error) => {
  try {
    return JSON.parse(error.message).error || error.message;
  } catch {
    return error.message || 'Something went wrong.';
  }
};

const textOf = (message) =>
  message.parts
    .filter((p) => p.type === 'text')
    .map((p) => p.text)
    .join('');

/**
 * The conversation: user messages, and assistant turns made of text, tool
 * activity lines, and (at the end) the review card with proposed changes.
 */
export default function CopilotMessageList({ agent, onPickHint }) {
  const { messages, isBusy, reviews, activeReviewId, decideHunk, decideAll, playPreview, error } = agent;
  const endRef = useRef(null);
  const last = messages[messages.length - 1];

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages, isBusy, reviews]);

  // Live reasoning of the running turn, shown in the thinking indicator.
  const liveReasoning =
    isBusy && last?.role === 'assistant'
      ? last.parts
          .filter((p) => p.type === 'reasoning')
          .map((p) => p.text)
          .join('\n')
          .slice(-600)
      : '';

  return (
    <div className="mb-3 space-y-2 flex-1 overflow-auto flex flex-col">
      {messages.length === 0 && !isBusy && <EmptyState onPick={onPickHint} />}

      {messages.map((msg) => {
        if (msg.role === 'user') {
          return (
            <div key={msg.id} className="flex justify-end">
              <div className="max-w-[85%] rounded px-2 py-1 text-sm whitespace-pre-wrap bg-white/10">{textOf(msg)}</div>
            </div>
          );
        }
        const review = reviews[msg.id];
        return (
          <div key={msg.id} className="flex justify-start">
            <div className="max-w-[95%] rounded px-2 py-1 text-sm space-y-1.5">
              {msg.parts.map((part, i) => {
                if (part.type === 'text' && part.text.trim()) {
                  return (
                    <div key={i} className="whitespace-pre-wrap">
                      {part.text}
                    </div>
                  );
                }
                if (part.type.startsWith('tool-')) {
                  const tool = part.type.slice(5);
                  const finalReply =
                    part.state === 'output-available' && endsTurn(tool, part.input, part.output)
                      ? part.input.final_reply
                      : null;
                  return (
                    <Fragment key={part.toolCallId || i}>
                      <ToolActivity part={part} />
                      {finalReply && <div className="whitespace-pre-wrap">{finalReply}</div>}
                    </Fragment>
                  );
                }
                return null;
              })}
              {review && (
                <ReviewCard
                  review={review}
                  isActive={activeReviewId === msg.id}
                  onDecideHunk={(hunkId, action) => decideHunk(msg.id, hunkId, action)}
                  onDecideAll={(action) => decideAll(msg.id, action)}
                  onPlayPreview={playPreview}
                />
              )}
            </div>
          </div>
        );
      })}

      {isBusy && <CopilotThinkingIndicator liveAssistant={{ reasoning: liveReasoning, phase: 'Working on it' }} />}

      {error && (
        <div className="rounded border border-red-400/30 bg-red-500/10 px-2 py-1 text-xs text-red-200">
          {errorText(error)}
        </div>
      )}
      <div ref={endRef} />
    </div>
  );
}
