import {
  APICallError,
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  type LanguageModel,
  type ModelMessage,
  type UIMessage,
} from 'ai';
import { instructions } from './instructions';
import type { Reasoning } from './request';
import { tools } from './tools';

// Server tools loop inside one request; a browser tool call ends it.
const MAX_SERVER_STEPS = 8;
const MAX_OUTPUT_TOKENS = 8192;

/** Prefix each line with its number, like `cat -n`, so the model can cite lines. */
export const withLineNumbers = (code: string) =>
  code
    .split('\n')
    .map((line, i) => `${String(i + 1).padStart(4)}| ${line}`)
    .join('\n');

export interface AgentRequest {
  messages: UIMessage[];
  code: string;
  model: LanguageModel;
  modelSpec: string;
  reasoning?: Reasoning;
  signal?: AbortSignal;
}

/**
 * Runs one round of the agent loop and streams it back as a UI message stream
 * (the format useChat reads).
 */
export async function createAgentResponse({
  messages,
  code,
  model,
  modelSpec,
  reasoning = 'low',
  signal,
}: AgentRequest) {
  const modelMessages: ModelMessage[] = [
    ...(await convertToModelMessages(messages, { tools })),
    // Fresh editor state goes last, so the cached prefix (instructions + history) stays stable.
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
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      tools,
      originalMessages: messages,
      sendReasoning: true,
      messageMetadata: ({ part }) => {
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
        if (APICallError.isInstance(error))
          return `The AI provider returned an error (${error.statusCode ?? 'unknown'}).`;
        return 'The copilot hit an error. Please try again.';
      },
    }),
  });
}
