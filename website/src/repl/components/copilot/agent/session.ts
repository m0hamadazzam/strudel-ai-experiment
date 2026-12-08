import { DefaultChatTransport, lastAssistantMessageIsCompleteWithToolCalls } from 'ai';
import { isBrowserTool, type Usage } from '../../../../agent/contract';
import { runBrowserTool, type ToolInput } from './browserTools';
import { buildHunks } from './diff';
import type { CopilotEditor } from './editor';
import {
  addUsage,
  EMPTY_USAGE,
  lastStepIsFinal,
  MAX_ROUNDS_PER_TURN,
  outcomeOf,
  type AgentMessage,
  type Outcome,
} from './turn';
import type { Review } from './useReviews';
import { createWorkspace, type Workspace } from './workspace';

const AGENT_API = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/api/agent`;
const STALE_NOTE =
  'The code in the editor changed while the copilot was working, so its edits could not be shown. Ask again to redo them on the new code.';

type ToolCall = { toolName: string; toolCallId: string; input: unknown; dynamic?: boolean };
export type ToolResult = { output: unknown } | { errorText: string };

// Per-turn state of the agent loop, kept outside React so the chat transport can read it.
export class AgentSession {
  private getEditor: () => CopilotEditor | null | undefined = () => null;
  private workspace: Workspace | null = null;
  private rounds = 0;
  private outcomes = new Map<string, Outcome>();
  private usage: Usage = EMPTY_USAGE;

  readonly transport = new DefaultChatTransport<AgentMessage>({
    api: AGENT_API,
    prepareSendMessagesRequest: ({ messages, body }) => ({ body: { ...body, messages, code: this.code() } }),
  });

  attach(getEditor: () => CopilotEditor | null | undefined) {
    this.getEditor = getEditor;
  }

  private code() {
    return this.workspace?.code ?? this.getEditor()?.code ?? '';
  }

  // Pending suggestions carry into the new turn so follow-ups build on them.
  startTurn() {
    const editor = this.getEditor();
    const base = editor?.code ?? '';
    this.workspace = { base, code: editor?.getCodeWithPendingChanges?.() ?? base };
    this.rounds = 0;
    this.usage = EMPTY_USAGE;
  }

  clear() {
    this.workspace = null;
  }

  runTool({ toolName, toolCallId, input, dynamic }: ToolCall): ToolResult | null {
    if (dynamic || !isBrowserTool(toolName)) return null;
    this.workspace ??= createWorkspace(this.getEditor()?.code ?? '');
    try {
      const output = runBrowserTool(toolName, input as ToolInput, this.workspace);
      this.outcomes.set(toolCallId, outcomeOf(toolName, input as ToolInput, output));
      return { output };
    } catch (err) {
      this.outcomes.set(toolCallId, 'failed');
      return { errorText: String((err as Error)?.message ?? err) };
    }
  }

  shouldResend(messages: AgentMessage[]) {
    if (!lastAssistantMessageIsCompleteWithToolCalls({ messages })) return false;
    if (lastStepIsFinal(messages.at(-1), this.outcomes)) return false;
    this.rounds += 1;
    return this.rounds <= MAX_ROUNDS_PER_TURN;
  }

  addUsage(usage?: Usage) {
    if (usage) this.usage = addUsage(this.usage, usage);
  }

  continuesAfter(message: AgentMessage, finishReason: string | undefined) {
    if (finishReason !== 'tool-calls' || this.rounds >= MAX_ROUNDS_PER_TURN) return false;
    return !lastStepIsFinal(message, this.outcomes);
  }

  endTurn(message: AgentMessage): Review | null {
    const ws = this.workspace;
    this.workspace = null;
    if (!ws) return null;
    const usage = this.usage;
    if (ws.code === ws.base) return { hunks: [], usage };
    if (this.getEditor()?.code !== ws.base) return { hunks: [], usage, note: STALE_NOTE };
    return { hunks: buildHunks(ws.base, ws.code, message.id), usage };
  }
}
