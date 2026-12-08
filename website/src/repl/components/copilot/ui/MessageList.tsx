import { useEffect, useRef } from 'react';
import type { CopilotAgent } from '../agent/useCopilotAgent';
import AssistantMessage from './AssistantMessage';
import EmptyState from './EmptyState';
import { errorText, partsText } from './format';
import ReviewCard from './ReviewCard';
import ThinkingIndicator from './ThinkingIndicator';

const MAX_REASONING_CHARS = 600;

export default function MessageList({ agent, onPick }: { agent: CopilotAgent; onPick: (prompt: string) => void }) {
  const { messages, isBusy, reviews, activeReviewId, decideHunk, decideAll, playPreview, error } = agent;
  const endRef = useRef<HTMLDivElement>(null);
  const last = messages.at(-1);
  const reasoning =
    isBusy && last?.role === 'assistant' ? partsText(last, 'reasoning').slice(-MAX_REASONING_CHARS) : '';

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages, isBusy, reviews]);

  if (messages.length === 0 && !isBusy) return <EmptyState onPick={onPick} />;

  return (
    <div role="log" aria-live="polite" className="flex flex-1 flex-col gap-4 overflow-y-auto px-3 py-3">
      {messages.map((message) =>
        message.role === 'user' ? (
          <div
            key={message.id}
            className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-2xl bg-lineHighlight px-3 py-1.5 text-sm"
          >
            {partsText(message, 'text')}
          </div>
        ) : (
          <AssistantMessage key={message.id} message={message}>
            {reviews[message.id] && (
              <ReviewCard
                review={reviews[message.id]}
                isActive={activeReviewId === message.id}
                onDecideHunk={(hunkId, decision) => decideHunk(message.id, hunkId, decision)}
                onDecideAll={(decision) => decideAll(message.id, decision)}
                onPlayPreview={playPreview}
              />
            )}
          </AssistantMessage>
        ),
      )}
      {isBusy && <ThinkingIndicator reasoning={reasoning} />}
      {error && (
        <div role="alert" className="rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {errorText(error)}
        </div>
      )}
      <div ref={endRef} />
    </div>
  );
}
