import type { LanguageModelUsage } from 'ai';

// USD per million tokens.
type Price = { input: number; output: number; cacheRead: number; cacheWrite: number };

const PRICES: Record<string, Price> = {
  'anthropic/claude-haiku-5-5': { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
  'anthropic/claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  'anthropic/claude-opus-5-5': { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
};

// Unknown models are priced high so the budget errs on the safe side.
const FALLBACK: Price = { input: 10, output: 50, cacheRead: 1, cacheWrite: 12.5 };

export function costOf(modelSpec: string, usage: LanguageModelUsage): number {
  const price = PRICES[modelSpec] ?? FALLBACK;
  const { noCacheTokens, cacheReadTokens = 0, cacheWriteTokens = 0 } = usage.inputTokenDetails ?? {};
  const uncached = noCacheTokens ?? Math.max(0, (usage.inputTokens ?? 0) - cacheReadTokens - cacheWriteTokens);
  const perToken =
    uncached * price.input +
    cacheReadTokens * price.cacheRead +
    cacheWriteTokens * price.cacheWrite +
    (usage.outputTokens ?? 0) * price.output;
  return perToken / 1_000_000;
}

export function readDailyBudget(env: Record<string, string | undefined>): number {
  const value = Number.parseFloat(env.DAILY_BUDGET_USD ?? '');
  return Number.isFinite(value) && value >= 0 ? value : 0.5;
}

// Spend for the current UTC day. In memory, so it holds for one server process.
export class SpendMeter {
  private day = '';
  private spent = 0;

  constructor(private now: () => number = Date.now) {}

  get spentToday() {
    this.roll();
    return this.spent;
  }

  exhausted(budgetUsd: number) {
    return budgetUsd > 0 && this.spentToday >= budgetUsd;
  }

  record(usd: number) {
    this.roll();
    this.spent += usd;
  }

  private roll() {
    const today = new Date(this.now()).toISOString().slice(0, 10);
    if (today !== this.day) {
      this.day = today;
      this.spent = 0;
    }
  }
}
