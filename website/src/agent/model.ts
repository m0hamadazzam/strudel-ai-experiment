import { createAnthropic } from '@ai-sdk/anthropic';
import { createOpenAI } from '@ai-sdk/openai';
import type { LanguageModel } from 'ai';

/**
 * Picks the model from the AI_MODEL env var, written as "provider/model-id",
 * e.g. "openai/gpt-5.1-codex-mini" or "anthropic/claude-sonnet-5-5".
 * Defaults to the model the old Python backend used, so existing setups with
 * only OPENAI_API_KEY keep working.
 */
export const DEFAULT_MODEL = 'openai/gpt-5.1-codex-mini';

export function getModelSpec(env: Record<string, string | undefined>) {
  const spec = env.AI_MODEL || (env.OPENAI_MODEL ? `openai/${env.OPENAI_MODEL}` : DEFAULT_MODEL);
  const slash = spec.indexOf('/');
  const provider = slash === -1 ? 'openai' : spec.slice(0, slash);
  const modelId = slash === -1 ? spec : spec.slice(slash + 1);
  return { provider, modelId, spec: `${provider}/${modelId}` };
}

export function getModel(env: Record<string, string | undefined>): {
  model: LanguageModel;
  provider: string;
  spec: string;
} {
  const { provider, modelId, spec } = getModelSpec(env);
  switch (provider) {
    case 'openai': {
      if (!env.OPENAI_API_KEY) throw new MissingKeyError('OPENAI_API_KEY');
      return { model: createOpenAI({ apiKey: env.OPENAI_API_KEY })(modelId), provider, spec };
    }
    case 'anthropic': {
      if (!env.ANTHROPIC_API_KEY) throw new MissingKeyError('ANTHROPIC_API_KEY');
      return { model: createAnthropic({ apiKey: env.ANTHROPIC_API_KEY })(modelId), provider, spec };
    }
    default:
      throw new Error(`Unknown AI provider "${provider}" in AI_MODEL. Use "openai/..." or "anthropic/...".`);
  }
}

export class MissingKeyError extends Error {
  constructor(public keyName: string) {
    super(`${keyName} is not set on the server.`);
  }
}
