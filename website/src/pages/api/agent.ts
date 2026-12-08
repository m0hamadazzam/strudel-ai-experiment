/**
 * POST /api/agent — the copilot's agent loop.
 *
 * The browser (useChat) sends the conversation plus the current working code.
 * The model runs here; server tools (docs lookup) run here in a loop, browser
 * tools (edit/check/sounds) are streamed to the browser, which runs them and
 * calls this route again with the results. That repeats until the model
 * answers without tool calls. See src/agent/handler.ts.
 */
import type { APIRoute } from 'astro';
import type { UIMessage } from 'ai';
import { createAgentResponse } from '../../agent/handler';
import { getModel, MissingKeyError } from '../../agent/model';
import { guardRequest, RateLimiter, readGuardConfig } from '../../agent/guard';

export const prerender = false;

const MAX_BODY_BYTES = 512 * 1024;
const MAX_MESSAGES = 200;
const MAX_CODE_CHARS = 60_000;

const env = { ...import.meta.env, ...process.env } as Record<string, string | undefined>;

const guardConfig = readGuardConfig(env);
const limiter = new RateLimiter();

const json = (status: number, error: string, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify({ error }), { status, headers: { 'content-type': 'application/json', ...headers } });

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const verdict = guardRequest(limiter, request, clientAddress, guardConfig);
  if (!verdict.ok) {
    return json(verdict.status, verdict.error, verdict.retryAfter ? { 'retry-after': String(verdict.retryAfter) } : {});
  }

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return json(413, 'This chat is too long. Start a new chat.');

  let body: { messages?: UIMessage[]; code?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, 'Invalid JSON body.');
  }
  const { messages } = body;
  if (!Array.isArray(messages) || messages.length === 0) return json(400, '`messages` is required.');
  if (messages.length > MAX_MESSAGES) return json(413, 'This chat is too long. Start a new chat.');
  const code = typeof body.code === 'string' ? body.code.slice(0, MAX_CODE_CHARS) : '';

  let selected: ReturnType<typeof getModel>;
  try {
    selected = getModel(env);
  } catch (err) {
    return json(err instanceof MissingKeyError ? 503 : 500, (err as Error).message);
  }

  return createAgentResponse({
    messages,
    code,
    model: selected.model,
    modelSpec: selected.spec,
    reasoning: env.AI_REASONING as 'low' | 'medium' | 'high' | undefined,
    signal: request.signal,
  });
};
