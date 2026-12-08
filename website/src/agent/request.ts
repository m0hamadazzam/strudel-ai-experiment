import { safeValidateUIMessages, type UIMessage } from 'ai';
import { tools } from './tools';

export const LIMITS = { bodyBytes: 512 * 1024, messages: 200, codeChars: 60_000 };

const REASONING_LEVELS = ['low', 'medium', 'high'] as const;
export type Reasoning = (typeof REASONING_LEVELS)[number];

export type AgentInput = { ok: true; messages: UIMessage[]; code: string };
export type AgentInputError = { ok: false; status: number; error: string };

const TOO_LONG = 'This chat is too long. Start a new chat.';
const fail = (status: number, error: string): AgentInputError => ({ ok: false, status, error });

export function parseReasoning(value: string | undefined): Reasoning | undefined {
  return REASONING_LEVELS.find((level) => level === value);
}

// Stops reading as soon as the limit is passed, so a huge body never sits in memory.
export async function readBody(request: Request, maxBytes: number): Promise<string | null> {
  if (Number(request.headers.get('content-length')) > maxBytes) return null;
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export async function parseAgentRequest(request: Request): Promise<AgentInput | AgentInputError> {
  const raw = await readBody(request, LIMITS.bodyBytes);
  if (raw === null) return fail(413, TOO_LONG);

  let body: { messages?: unknown; code?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return fail(400, 'Invalid JSON body.');
  }

  const { messages } = body;
  if (!Array.isArray(messages) || messages.length === 0) return fail(400, '`messages` is required.');
  if (messages.length > LIMITS.messages) return fail(413, TOO_LONG);
  if (messages.some((m) => m?.role === 'system')) return fail(400, 'System messages are not accepted.');

  const validated = await safeValidateUIMessages({ messages, tools });
  if (!validated.success) return fail(400, 'Invalid `messages`.');

  const code = typeof body.code === 'string' ? body.code.slice(0, LIMITS.codeChars) : '';
  return { ok: true, messages: validated.data, code };
}
