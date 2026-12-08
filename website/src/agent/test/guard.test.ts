import { describe, expect, it } from 'vitest';
import { clientIp, guardRequest, originAllowed, RateLimiter, readGuardConfig } from '../guard';

const req = (headers: Record<string, string> = {}) =>
  new Request('http://app.example/api/agent', { method: 'POST', headers });

const config = (over: Partial<ReturnType<typeof readGuardConfig>> = {}) => ({
  ...readGuardConfig({}),
  ...over,
});

describe('readGuardConfig', () => {
  it('uses defaults and parses env', () => {
    expect(readGuardConfig({})).toEqual({
      perMinute: 10,
      perVisitorPerDay: 60,
      perDay: 300,
      allowedOrigins: [],
      trustedProxyHops: 0,
    });
    expect(
      readGuardConfig({
        RATE_LIMIT_PER_MINUTE: '5',
        RATE_LIMIT_PER_VISITOR_DAY: '20',
        RATE_LIMIT_PER_DAY: '0',
        ALLOWED_ORIGINS: 'https://a.example/, https://b.example',
        TRUSTED_PROXY_HOPS: '1',
      }),
    ).toEqual({
      perMinute: 5,
      perVisitorPerDay: 20,
      perDay: 0,
      allowedOrigins: ['https://a.example', 'https://b.example'],
      trustedProxyHops: 1,
    });
  });

  it('ignores invalid numbers', () => {
    expect(readGuardConfig({ RATE_LIMIT_PER_MINUTE: 'abc', RATE_LIMIT_PER_DAY: '-3' }).perMinute).toBe(10);
    expect(readGuardConfig({ RATE_LIMIT_PER_DAY: '-3' }).perDay).toBe(300);
  });
});

describe('clientIp', () => {
  it('uses the socket address when no proxy is trusted', () => {
    expect(clientIp(req({ 'x-forwarded-for': '6.6.6.6' }), '1.2.3.4', 0)).toBe('1.2.3.4');
  });

  it('takes the entry added by the nearest trusted proxy, not a spoofed first entry', () => {
    const r = req({ 'x-forwarded-for': '6.6.6.6, 9.9.9.9' });
    expect(clientIp(r, '10.0.0.1', 1)).toBe('9.9.9.9');
    expect(clientIp(r, '10.0.0.1', 2)).toBe('6.6.6.6');
  });

  it('falls back to the socket address when the header is missing', () => {
    expect(clientIp(req(), '1.2.3.4', 1)).toBe('1.2.3.4');
  });
});

describe('originAllowed', () => {
  it('allows requests without an Origin header', () => {
    expect(originAllowed(req(), [])).toBe(true);
  });

  it('allows same-host requests by default and blocks others', () => {
    expect(originAllowed(req({ origin: 'http://app.example', host: 'app.example' }), [])).toBe(true);
    expect(originAllowed(req({ origin: 'https://evil.example', host: 'app.example' }), [])).toBe(false);
  });

  it('uses the allow list when set', () => {
    const list = ['https://strudel.example'];
    expect(originAllowed(req({ origin: 'https://strudel.example' }), list)).toBe(true);
    expect(originAllowed(req({ origin: 'http://app.example', host: 'app.example' }), list)).toBe(false);
  });
});

describe('RateLimiter', () => {
  it('limits calls per visitor per minute, then frees them', () => {
    let now = Date.parse('2026-01-01T12:00:00Z');
    const limiter = new RateLimiter(() => now);
    const c = config({ perMinute: 2 });
    expect(limiter.check('a', c).ok).toBe(true);
    expect(limiter.check('a', c).ok).toBe(true);
    const blocked = limiter.check('a', c);
    expect(blocked).toMatchObject({ ok: false, status: 429 });
    expect(limiter.check('b', c).ok).toBe(true); // other visitors are not affected
    now += 61_000;
    expect(limiter.check('a', c).ok).toBe(true);
  });

  it('enforces the daily budget and resets at midnight UTC', () => {
    let now = Date.parse('2026-01-01T23:59:00Z');
    const limiter = new RateLimiter(() => now);
    const c = config({ perMinute: 0, perDay: 2 });
    expect(limiter.check('a', c).ok).toBe(true);
    expect(limiter.check('b', c).ok).toBe(true);
    const blocked = limiter.check('c', c);
    expect(blocked).toMatchObject({ ok: false, status: 429, retryAfter: 60 });
    now += 60_000;
    expect(limiter.check('c', c).ok).toBe(true);
  });

  it('caps each visitor per day without blocking others', () => {
    let now = Date.parse('2026-01-01T12:00:00Z');
    const limiter = new RateLimiter(() => now);
    const c = config({ perMinute: 0, perVisitorPerDay: 2, perDay: 0 });
    expect(limiter.check('a', c).ok).toBe(true);
    expect(limiter.check('a', c).ok).toBe(true);
    expect(limiter.check('a', c)).toMatchObject({ ok: false, status: 429, retryAfter: 43_200 });
    expect(limiter.check('b', c).ok).toBe(true);
    now += 12 * 3_600_000;
    expect(limiter.check('a', c).ok).toBe(true);
  });

  it('does not count blocked calls toward the daily budget', () => {
    const now = Date.parse('2026-01-01T12:00:00Z');
    const limiter = new RateLimiter(() => now);
    const c = config({ perMinute: 1, perDay: 2 });
    expect(limiter.check('a', c).ok).toBe(true);
    expect(limiter.check('a', c).ok).toBe(false);
    expect(limiter.check('b', c).ok).toBe(true);
  });
});

describe('guardRequest', () => {
  it('rejects other sites before counting', () => {
    const limiter = new RateLimiter();
    const result = guardRequest(
      limiter,
      req({ origin: 'https://evil.example', host: 'app.example' }),
      '1.1.1.1',
      config(),
    );
    expect(result).toMatchObject({ ok: false, status: 403 });
  });
});
