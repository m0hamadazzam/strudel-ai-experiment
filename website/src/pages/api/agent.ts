import type { APIRoute } from 'astro';
import { costOf, readDailyBudget, SpendMeter } from '../../agent/budget';
import { guardRequest, RateLimiter, readGuardConfig, secondsToMidnightUtc } from '../../agent/guard';
import { initErrorTracking, reportError } from '../../agent/errors';
import { createAgentResponse } from '../../agent/handler';
import { getModel, MissingKeyError } from '../../agent/model';
import { parseAgentRequest, parseReasoning } from '../../agent/request';

export const prerender = false;

const env = { ...import.meta.env, ...process.env } as Record<string, string | undefined>;
await initErrorTracking(env);
const guardConfig = readGuardConfig(env);
const limiter = new RateLimiter();
const dailyBudget = readDailyBudget(env);
const spend = new SpendMeter();

const json = (status: number, error: string, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify({ error }), { status, headers: { 'content-type': 'application/json', ...headers } });

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const verdict = guardRequest(limiter, request, clientAddress, guardConfig);
  if (!verdict.ok) {
    return json(verdict.status, verdict.error, verdict.retryAfter ? { 'retry-after': String(verdict.retryAfter) } : {});
  }

  if (spend.exhausted(dailyBudget)) {
    return json(429, "The copilot has used today's budget. Please try again tomorrow.", {
      'retry-after': String(secondsToMidnightUtc(Date.now())),
    });
  }

  const input = await parseAgentRequest(request);
  if (!input.ok) return json(input.status, input.error);

  let selected: ReturnType<typeof getModel>;
  try {
    selected = getModel(env);
  } catch (err) {
    if (!(err instanceof MissingKeyError)) reportError(err);
    return json(err instanceof MissingKeyError ? 503 : 500, (err as Error).message);
  }

  return createAgentResponse({
    messages: input.messages,
    code: input.code,
    model: selected.model,
    modelSpec: selected.spec,
    reasoning: parseReasoning(env.AI_REASONING),
    signal: request.signal,
    onUsage: (usage) => spend.record(costOf(selected.spec, usage)),
  });
};
