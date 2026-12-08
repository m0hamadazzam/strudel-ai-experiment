import {
  APICallError,
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  type LanguageModel,
  type LanguageModelUsage,
  type ModelMessage,
  type UIMessage,
} from 'ai';
import type { MessageMetadata } from './contract';
import { reportError } from './errors';
import { instructions } from './instructions';
import type { Reasoning } from './request';
import { tools } from './tools';

// Server tools loop inside one request; a browser tool call ends it.
const MAX_SERVER_STEPS = 8;
const MAX_OUTPUT_TOKENS = 8192;

// Line numbers let the model cite lines.
const withLineNumbers = (code: string) =>
  code
    .split('\n')
    .map((line, i) => `${String(i + 1).padStart(4)}| ${line}`)
    .join('\n');

interface AgentRequest {
  messages: UIMessage[];
  code: string;
  model: LanguageModel;
  modelSpec: string;
  reasoning?: Reasoning;
  signal?: AbortSignal;
  onUsage?: (usage: LanguageModelUsage) => void;
}

// One round of the agent loop, streamed in the format useChat reads.
export async function createAgentResponse({
  messages,
  code,
  model,
  modelSpec,
  reasoning = 'low',
  signal,
  onUsage,
}: AgentRequest) {
  const modelMessages: ModelMessage[] = [
    ...(await convertToModelMessages(messages, { tools })),
    // Editor state goes last so the cached prefix stays stable.
    {
      role: 'user',
      content: `<editor_code>\n${code ? withLineNumbers(code) : '(empty)'}\n</editor_code>\n(Automatic context: the current working code. Not a message from the user.)`,
    },
  ];

  const result = streamText({
    model,
    instructions: {
      role: 'system',
      content: instructions,
      providerOptions: { anthropic: { cacheControl: { type: 'ephemeral' } } },
    },
    messages: modelMessages,
    tools,
    stopWhen: isStepCount(MAX_SERVER_STEPS),
    reasoning,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    abortSignal: signal,
    onStepEnd: (step) => onUsage?.(step.usage),
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      tools,
      originalMessages: messages,
      sendReasoning: true,
      messageMetadata: ({ part }): MessageMetadata | undefined => {
        if (part.type === 'start') return { model: modelSpec };
        if (part.type === 'finish') {
          return {
            model: modelSpec,
            usage: {
              inputTokens: part.totalUsage.inputTokens ?? 0,
              outputTokens: part.totalUsage.outputTokens ?? 0,
              cachedInputTokens: part.totalUsage.inputTokenDetails?.cacheReadTokens ?? 0,
            },
          };
        }
      },
      onError: (error) => {
        console.error('[agent]', error);
        reportError(error, { model: modelSpec });
        if (APICallError.isInstance(error))
          return `The AI provider returned an error (${error.statusCode ?? 'unknown'}).`;
        return 'The copilot hit an error. Please try again.';
      },
    }),
  });
}
