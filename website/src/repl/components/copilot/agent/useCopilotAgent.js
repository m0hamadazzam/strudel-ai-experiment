import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, lastAssistantMessageIsCompleteWithToolCalls } from 'ai';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BROWSER_TOOLS, endsTurn, runBrowserTool } from './browserTools';
import { buildHunks } from './diff';
import { createWorkspace } from './workspace';

/** Safety cap on browser round trips per user message (each edit/check is one). */
const MAX_ROUNDS_PER_TURN = 24;
const PATCH_ACTION_EVENT = 'strudel-ai-patch-hunk-action';
const AGENT_API = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/api/agent`;

const EMPTY_USAGE = { inputTokens: 0, outputTokens: 0, cachedInputTokens: 0 };

const addUsage = (a, b) => ({
  inputTokens: a.inputTokens + (b?.inputTokens || 0),
  outputTokens: a.outputTokens + (b?.outputTokens || 0),
  cachedInputTokens: a.cachedInputTokens + (b?.cachedInputTokens || 0),
});

/**
 * True when the message's last step ends on a final, clean edit (see endsTurn)
 * and none of its browser tool calls failed, so no further round trip is needed.
 */
const lastStepIsFinal = (message, outcomes) => {
  if (message?.role !== 'assistant') return false;
  const parts = message.parts || [];
  const lastStep = parts.slice(parts.map((p) => p.type).lastIndexOf('step-start') + 1);
  const calls = lastStep.filter((p) => p.type.startsWith('tool-') && BROWSER_TOOLS.has(p.type.slice(5)));
  if (calls.length === 0) return false;
  if (calls.some((p) => outcomes.get(p.toolCallId) === 'failed')) return false;
  return outcomes.get(calls[calls.length - 1].toolCallId) === 'final';
};

const setHunkStatus = (review, hunkId, status) =>
  review && {
    ...review,
    hunks: review.hunks.map((h) => (h.id === hunkId && h.status === 'pending' ? { ...h, status } : h)),
  };

/**
 * The copilot's agent loop, on the browser side.
 *
 * - Each user message starts a "turn" with a fresh workspace (working copy of
 *   the editor code, including any still-pending suggestions).
 * - The server streams the model's reply. Browser tool calls (edit, check,
 *   sounds) run here against the workspace, and their results are sent back
 *   automatically until the model stops calling tools.
 * - When the turn ends, the workspace is diffed against the editor and shown
 *   as hunks the user can accept or reject, in the sidebar and in the editor.
 *
 * @param {React.RefObject<any>} editorRef StrudelMirror instance ref.
 */
export function useCopilotAgent(editorRef) {
  const workspaceRef = useRef(null);
  const roundsRef = useRef(0);
  const toolOutcomesRef = useRef(new Map()); // toolCallId -> 'final' | 'failed' | 'ok'
  const turnUsageRef = useRef(EMPTY_USAGE);
  const [reviews, setReviews] = useState({}); // assistant message id -> { hunks, note?, superseded? }
  const [activeReviewId, setActiveReviewId] = useState(null);
  const [sessionUsage, setSessionUsage] = useState(EMPTY_USAGE);
  const activeReviewIdRef = useRef(null);
  activeReviewIdRef.current = activeReviewId;

  const editor = () => editorRef?.current;

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: AGENT_API,
        prepareSendMessagesRequest: ({ messages, body }) => ({
          body: { ...body, messages, code: workspaceRef.current?.code ?? editor()?.code ?? '' },
        }),
      }),
    [],
  );

  const finishTurn = (message) => {
    const ws = workspaceRef.current;
    workspaceRef.current = null;
    if (!ws || !message) return;
    const usage = turnUsageRef.current;
    if (ws.code === ws.base) {
      setReviews((prev) => ({ ...prev, [message.id]: { hunks: [], usage } }));
      return;
    }
    const ed = editor();
    if (!ed?.setPatchReview || ed.code !== ws.base) {
      setReviews((prev) => ({
        ...prev,
        [message.id]: {
          hunks: [],
          usage,
          note: 'The code in the editor changed while the copilot was working, so its edits could not be shown. Ask again to redo them on the new code.',
        },
      }));
      return;
    }
    const hunks = buildHunks(ws.base, ws.code, message.id);
    setReviews((prev) => ({ ...prev, [message.id]: { hunks, usage } }));
    ed.setPatchReview(hunks);
    setActiveReviewId(message.id);
  };

  const chat = useChat({
    transport,
    sendAutomaticallyWhen: ({ messages }) => {
      if (!lastAssistantMessageIsCompleteWithToolCalls({ messages })) return false;
      if (lastStepIsFinal(messages[messages.length - 1], toolOutcomesRef.current)) return false;
      roundsRef.current += 1;
      return roundsRef.current <= MAX_ROUNDS_PER_TURN;
    },
    onToolCall: ({ toolCall }) => {
      if (toolCall.dynamic || !BROWSER_TOOLS.has(toolCall.toolName)) return;
      if (!workspaceRef.current) workspaceRef.current = createWorkspace(editor()?.code ?? '');
      try {
        const output = runBrowserTool(toolCall.toolName, toolCall.input, workspaceRef.current);
        const outcome = endsTurn(toolCall.toolName, toolCall.input, output)
          ? 'final'
          : output?.ok === false
            ? 'failed'
            : 'ok';
        toolOutcomesRef.current.set(toolCall.toolCallId, outcome);
        // No await: awaiting inside onToolCall can deadlock the chat's job queue.
        chat.addToolOutput({ tool: toolCall.toolName, toolCallId: toolCall.toolCallId, output });
      } catch (err) {
        toolOutcomesRef.current.set(toolCall.toolCallId, 'failed');
        chat.addToolOutput({
          tool: toolCall.toolName,
          toolCallId: toolCall.toolCallId,
          state: 'output-error',
          errorText: String(err?.message || err),
        });
      }
    },
    onFinish: ({ message, isAbort, isError, finishReason }) => {
      const usage = message?.metadata?.usage;
      if (usage) {
        turnUsageRef.current = addUsage(turnUsageRef.current, usage);
        setSessionUsage((prev) => addUsage(prev, usage));
      }
      // A request that ended on tool calls is followed by another round trip,
      // unless it was stopped or hit the round limit.
      const continues =
        finishReason === 'tool-calls' &&
        !isAbort &&
        !isError &&
        roundsRef.current < MAX_ROUNDS_PER_TURN &&
        !lastStepIsFinal(message, toolOutcomesRef.current);
      if (!continues) finishTurn(message);
    },
  });

  const supersedeActiveReview = () => {
    const id = activeReviewIdRef.current;
    if (!id) return;
    setReviews((prev) => ({ ...prev, [id]: { ...prev[id], superseded: true } }));
    editor()?.clearPatchReview?.();
    setActiveReviewId(null);
  };

  const send = (text) => {
    if (!text.trim() || chat.status === 'submitted' || chat.status === 'streaming') return;
    const ed = editor();
    const base = ed?.code ?? '';
    // Carry pending suggestions into the new turn so follow-ups build on them.
    const working = ed?.getCodeWithPendingChanges?.() ?? base;
    supersedeActiveReview();
    workspaceRef.current = { base, code: working };
    roundsRef.current = 0;
    turnUsageRef.current = EMPTY_USAGE;
    chat.sendMessage({ text });
  };

  const decideHunk = (messageId, hunkId, action) => {
    const ed = editor();
    if (messageId !== activeReviewIdRef.current || !ed) return;
    const ok = action === 'accept' ? ed.acceptPatchHunk(hunkId) : ed.rejectPatchHunk(hunkId);
    if (!ok) return;
    setReviews((prev) => ({
      ...prev,
      [messageId]: setHunkStatus(prev[messageId], hunkId, action === 'accept' ? 'accepted' : 'rejected'),
    }));
  };

  const decideAll = (messageId, action) => {
    const review = reviews[messageId];
    if (!review) return;
    // Accept in document order; each accept shifts later offsets, which the editor remaps.
    for (const h of [...review.hunks].sort((a, b) => a.start - b.start)) {
      if (h.status === 'pending') decideHunk(messageId, h.id, action);
    }
  };

  // Hunks can also be accepted/rejected from the buttons inside the editor.
  useEffect(() => {
    const onEditorAction = (event) => {
      const { source, hunkId, action, applied } = event?.detail || {};
      const id = activeReviewIdRef.current;
      if (source !== 'editor' || !hunkId || !id || (action === 'accept' && !applied)) return;
      setReviews((prev) => ({
        ...prev,
        [id]: setHunkStatus(prev[id], hunkId, action === 'accept' ? 'accepted' : 'rejected'),
      }));
    };
    window.addEventListener(PATCH_ACTION_EVENT, onEditorAction);
    return () => window.removeEventListener(PATCH_ACTION_EVENT, onEditorAction);
  }, []);

  // When every hunk of the active review is decided, clear the editor overlay.
  useEffect(() => {
    if (!activeReviewId) return;
    const review = reviews[activeReviewId];
    if (review && !review.hunks.some((h) => h.status === 'pending')) {
      editor()?.clearPatchReview?.();
      setActiveReviewId(null);
    }
  }, [reviews, activeReviewId]);

  // Leave the editor clean when the sidebar unmounts.
  useEffect(() => () => editor()?.clearPatchReview?.(), []);

  const newChat = () => {
    chat.stop();
    supersedeActiveReview();
    workspaceRef.current = null;
    chat.setMessages([]);
    setReviews({});
    chat.clearError();
  };

  const playPreview = () => editor()?.evaluate?.();

  return {
    messages: chat.messages,
    status: chat.status,
    error: chat.error,
    isBusy: chat.status === 'submitted' || chat.status === 'streaming',
    send,
    stop: chat.stop,
    newChat,
    reviews,
    activeReviewId,
    decideHunk,
    decideAll,
    playPreview,
    sessionUsage,
  };
}
