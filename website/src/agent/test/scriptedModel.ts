import { simulateReadableStream } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';

/** Test helper: a fake model that plays back one scripted step per call. */
export type Step = { toolCalls?: { name: string; input: object }[]; text?: string };

const usage = {
  inputTokens: { total: 100, noCache: 100, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 20, text: 20, reasoning: undefined },
};

let callCounter = 0;

export function stepStream(step: Step) {
  const chunks: any[] = [];
  if (step.text) {
    chunks.push(
      { type: 'text-start', id: 't' },
      { type: 'text-delta', id: 't', delta: step.text },
      { type: 'text-end', id: 't' },
    );
  }
  for (const call of step.toolCalls ?? []) {
    callCounter += 1;
    chunks.push({
      type: 'tool-call',
      toolCallId: `call_${callCounter}`,
      toolName: call.name,
      input: JSON.stringify(call.input),
    });
  }
  chunks.push({
    type: 'finish',
    finishReason: { unified: step.toolCalls?.length ? 'tool-calls' : 'stop', raw: undefined },
    usage,
  });
  return { stream: simulateReadableStream({ chunks }) };
}

export function scriptedModel(steps: Step[]) {
  return new MockLanguageModelV4({ doStream: steps.map(stepStream) as any });
}
