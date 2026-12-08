import type { APIRoute } from 'astro';
import { guardRequest, RateLimiter, readGuardConfig } from '../../agent/guard';
import { createAgentResponse } from '../../agent/handler';
import { getModel, MissingKeyError } from '../../agent/model';
import { parseAgentRequest, parseReasoning } from '../../agent/request';

export const prerender = false;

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

  const input = await parseAgentRequest(request);
  if (!input.ok) return json(input.status, input.error);

  let selected: ReturnType<typeof getModel>;
  try {
    selected = getModel(env);
  } catch (err) {
    return json(err instanceof MissingKeyError ? 503 : 500, (err as Error).message);
  }

  return createAgentResponse({
    messages: input.messages,
    code: input.code,
    model: selected.model,
    modelSpec: selected.spec,
    reasoning: parseReasoning(env.AI_REASONING),
    signal: request.signal,
  });
};
