import type { UIMessage } from 'ai';
import { isBrowserTool, type MessageMetadata, type Usage } from '../../../../agent/contract';

export type Outcome = 'final' | 'failed' | 'ok';
export type AgentMessage = UIMessage<MessageMetadata>;

export const MAX_ROUNDS_PER_TURN = 24;
export const EMPTY_USAGE: Usage = { inputTokens: 0, outputTokens: 0, cachedInputTokens: 0 };

export const addUsage = (a: Usage, b?: Partial<Usage>): Usage => ({
  inputTokens: a.inputTokens + (b?.inputTokens ?? 0),
  outputTokens: a.outputTokens + (b?.outputTokens ?? 0),
  cachedInputTokens: a.cachedInputTokens + (b?.cachedInputTokens ?? 0),
});

type EditOutput = { ok?: boolean; check?: { ok?: boolean; soundWarnings?: unknown } };

// A final reply on an edit whose code checks clean ends the turn without another round trip.
export function endsTurn(name: string, input: { final_reply?: string } | undefined, output: unknown) {
  if (name !== 'edit_code' && name !== 'write_code') return false;
  const out = output as EditOutput | undefined;
  return !!input?.final_reply?.trim() && out?.ok === true && out.check?.ok === true && !out.check.soundWarnings;
}

export function outcomeOf(name: string, input: { final_reply?: string } | undefined, output: unknown): Outcome {
  if (endsTurn(name, input, output)) return 'final';
  return (output as { ok?: boolean } | undefined)?.ok === false ? 'failed' : 'ok';
}

type ToolPart = { type: string; toolCallId: string };

const browserCalls = (message: AgentMessage) => {
  const parts = message.parts;
  const lastStep = parts.slice(parts.map((p) => p.type).lastIndexOf('step-start') + 1);
  return lastStep.filter(
    (p): p is AgentMessage['parts'][number] & ToolPart => p.type.startsWith('tool-') && isBrowserTool(p.type.slice(5)),
  );
};

// True when the last step's browser calls all succeeded and the last one ended the turn.
export function lastStepIsFinal(message: AgentMessage | undefined, outcomes: Map<string, Outcome>) {
  if (message?.role !== 'assistant') return false;
  const calls = browserCalls(message);
  if (calls.length === 0 || calls.some((p) => outcomes.get(p.toolCallId) === 'failed')) return false;
  return outcomes.get(calls[calls.length - 1].toolCallId) === 'final';
}
