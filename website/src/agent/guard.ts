/**
 * Abuse protection for POST /api/agent.
 *
 * The route spends the server's AI key on every call, and there is no login,
 * so this file decides who may call it and how often:
 *   1. Origin check: browsers on other websites may not call the route.
 *   2. Per-visitor limit: at most N calls per minute from one IP address.
 *   3. Daily budget: at most M calls per day for the whole server.
 *
 * Counters live in memory. That is correct for one server process (the
 * standalone Node build). If you ever run several instances, move the
 * counters to a shared store such as Redis.
 *
 * Every limit is set by an environment variable; 0 turns a limit off.
 */

export type GuardConfig = {
  /** Calls per minute per visitor. The agent calls the route once per tool round-trip, so one chat turn can use several. */
  perMinute: number;
  /** Calls per UTC day for the whole server. */
  perDay: number;
  /** Exact origins allowed to call the route, e.g. "https://strudel.example.com". Empty = same host as the request. */
  allowedOrigins: string[];
  /** How many proxies sit in front of the server. 0 = use the socket address, 1 = use the last X-Forwarded-For entry, and so on. */
  trustedProxyHops: number;
};

const int = (value: string | undefined, fallback: number) => {
  if (value === undefined || value.trim() === '') return fallback;
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

export function readGuardConfig(env: Record<string, string | undefined>): GuardConfig {
  return {
    perMinute: int(env.RATE_LIMIT_PER_MINUTE, 30),
    perDay: int(env.RATE_LIMIT_PER_DAY, 2000),
    allowedOrigins: (env.ALLOWED_ORIGINS ?? '')
      .split(',')
      .map((o) => o.trim().replace(/\/$/, ''))
      .filter(Boolean),
    trustedProxyHops: int(env.TRUSTED_PROXY_HOPS, 0),
  };
}

/** The visitor's IP. Takes the entry the nearest trusted proxy added, so a client cannot fake it. */
export function clientIp(request: Request, socketAddress: string | undefined, hops: number): string {
  if (hops > 0) {
    const forwarded = (request.headers.get('x-forwarded-for') ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const entry = forwarded[forwarded.length - hops];
    if (entry) return entry;
  }
  return socketAddress || 'unknown';
}

/** True when the request comes from an allowed site, or from a non-browser client that sends no Origin. */
export function originAllowed(request: Request, allowedOrigins: string[]): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true; // curl, server-to-server: not a cross-site browser call. The rate limits still apply.
  if (allowedOrigins.length > 0) return allowedOrigins.includes(origin);
  try {
    const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export type GuardResult = { ok: true } | { ok: false; status: number; error: string; retryAfter?: number };

export class RateLimiter {
  private perVisitor = new Map<string, number[]>();
  private day = '';
  private dayCount = 0;
  private lastSweep = 0;

  constructor(private now: () => number = Date.now) {}

  check(ip: string, config: GuardConfig): GuardResult {
    const now = this.now();

    // Daily budget for the whole server (resets at 00:00 UTC).
    const today = new Date(now).toISOString().slice(0, 10);
    if (today !== this.day) {
      this.day = today;
      this.dayCount = 0;
    }
    if (config.perDay > 0 && this.dayCount >= config.perDay) {
      const midnight = Date.parse(`${today}T00:00:00Z`) + 86_400_000;
      return {
        ok: false,
        status: 429,
        error: 'The copilot has reached its daily limit. Please try again tomorrow.',
        retryAfter: Math.ceil((midnight - now) / 1000),
      };
    }

    // Per-visitor sliding window of one minute.
    if (config.perMinute > 0) {
      const windowStart = now - 60_000;
      const hits = (this.perVisitor.get(ip) ?? []).filter((t) => t > windowStart);
      if (hits.length >= config.perMinute) {
        this.perVisitor.set(ip, hits);
        return {
          ok: false,
          status: 429,
          error: 'Too many requests. Please wait a moment and try again.',
          retryAfter: Math.max(1, Math.ceil((hits[0] + 60_000 - now) / 1000)),
        };
      }
      hits.push(now);
      this.perVisitor.set(ip, hits);
      this.sweep(now);
    }

    this.dayCount += 1;
    return { ok: true };
  }

  /** Drop visitors with no calls in the last minute, at most once a minute, so memory stays small. */
  private sweep(now: number) {
    if (now - this.lastSweep < 60_000) return;
    this.lastSweep = now;
    for (const [ip, hits] of this.perVisitor) {
      if (hits[hits.length - 1] <= now - 60_000) this.perVisitor.delete(ip);
    }
  }
}

/** Runs all checks for one request. */
export function guardRequest(
  limiter: RateLimiter,
  request: Request,
  socketAddress: string | undefined,
  config: GuardConfig,
): GuardResult {
  if (!originAllowed(request, config.allowedOrigins)) {
    return { ok: false, status: 403, error: 'This site is not allowed to use the copilot.' };
  }
  return limiter.check(clientIp(request, socketAddress, config.trustedProxyHops), config);
}
