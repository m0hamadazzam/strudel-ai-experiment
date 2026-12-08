import type { LanguageModelUsage } from 'ai';
import { describe, expect, it } from 'vitest';
import { costOf, readDailyBudget, SpendMeter } from '../budget';

const usage = (input: number, output: number, cacheRead = 0, cacheWrite = 0): LanguageModelUsage => ({
  inputTokens: input + cacheRead + cacheWrite,
  inputTokenDetails: { noCacheTokens: input, cacheReadTokens: cacheRead, cacheWriteTokens: cacheWrite },
  outputTokens: output,
  outputTokenDetails: { textTokens: output, reasoningTokens: 0 },
  totalTokens: input + cacheRead + cacheWrite + output,
});

describe('costOf', () => {
  it('prices input, output and cache tokens per model', () => {
    expect(costOf('anthropic/claude-haiku-5-5', usage(1_000_000, 1_000_000))).toBeCloseTo(0.6);
    expect(costOf('anthropic/claude-sonnet-5-5', usage(0, 0, 1_000_000, 1_000_000))).toBeCloseTo(2.6);
  });

  it('prices unknown models high', () => {
    expect(costOf('openai/unknown', usage(1_000_000, 0))).toBeCloseTo(10);
  });

  it('falls back to total input tokens when details are missing', () => {
    const u = { ...usage(0, 0), inputTokens: 1_000_000, inputTokenDetails: undefined } as unknown as LanguageModelUsage;
    expect(costOf('anthropic/claude-haiku-5-5', u)).toBeCloseTo(0.1);
  });
});

describe('readDailyBudget', () => {
  it('defaults to 0.50 and parses env', () => {
    expect(readDailyBudget({})).toBe(0.5);
    expect(readDailyBudget({ DAILY_BUDGET_USD: '2' })).toBe(2);
    expect(readDailyBudget({ DAILY_BUDGET_USD: '0' })).toBe(0);
    expect(readDailyBudget({ DAILY_BUDGET_USD: 'abc' })).toBe(0.5);
  });
});

describe('SpendMeter', () => {
  it('stops at the budget and resets at midnight UTC', () => {
    let now = Date.parse('2026-01-01T23:00:00Z');
    const meter = new SpendMeter(() => now);
    meter.record(0.3);
    expect(meter.exhausted(0.5)).toBe(false);
    meter.record(0.25);
    expect(meter.exhausted(0.5)).toBe(true);
    now += 3_600_000;
    expect(meter.exhausted(0.5)).toBe(false);
  });

  it('treats a zero budget as no limit', () => {
    const meter = new SpendMeter();
    meter.record(100);
    expect(meter.exhausted(0)).toBe(false);
  });
});
