import { useChat } from '@ai-sdk/react';
import { useEffect, useState } from 'react';
import { addUsage, EMPTY_USAGE, type AgentMessage } from './turn';
import type { EditorRef } from './editor';
import { AgentSession } from './session';
import { useReviews } from './useReviews';

export function useCopilotAgent(editorRef: EditorRef) {
  const [session] = useState(() => new AgentSession());
  const [sessionUsage, setSessionUsage] = useState(EMPTY_USAGE);
  const reviews = useReviews(editorRef);

  useEffect(() => {
    session.attach(() => editorRef?.current);
  }, [session, editorRef]);

  const chat = useChat<AgentMessage>({
    transport: session.transport,
    sendAutomaticallyWhen: ({ messages }) => session.shouldResend(messages),
    onToolCall: ({ toolCall }) => {
      const result = session.runTool(toolCall);
      if (!result) return;
      const { toolName: tool, toolCallId } = toolCall;
      // Not awaited: awaiting inside onToolCall can deadlock the chat's job queue.
      if ('output' in result) chat.addToolOutput({ tool, toolCallId, output: result.output });
      else chat.addToolOutput({ tool, toolCallId, state: 'output-error', errorText: result.errorText });
    },
    onFinish: ({ message, isAbort, isError, finishReason }) => {
      const usage = message.metadata?.usage;
      session.addUsage(usage);
      if (usage) setSessionUsage((prev) => addUsage(prev, usage));
      if (!isAbort && !isError && session.continuesAfter(message, finishReason)) return;
      const review = session.endTurn(message);
      if (review) reviews.addReview(message.id, review);
    },
  });

  const isBusy = chat.status === 'submitted' || chat.status === 'streaming';

  const send = (text: string) => {
    if (!text.trim() || isBusy) return;
    session.startTurn();
    reviews.supersede();
    chat.sendMessage({ text });
  };

  const newChat = () => {
    chat.stop();
    reviews.reset();
    session.clear();
    chat.setMessages([]);
    chat.clearError();
  };

  return {
    ...reviews,
    messages: chat.messages,
    status: chat.status,
    error: chat.error,
    isBusy,
    send,
    stop: chat.stop,
    newChat,
    playPreview: () => editorRef?.current?.evaluate?.(),
    sessionUsage,
  };
}

export type CopilotAgent = ReturnType<typeof useCopilotAgent>;
