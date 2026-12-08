// Origin check, per-visitor and daily limits. Counters are in memory, so they hold for one server process.

type GuardConfig = {
  perMinute: number;
  perVisitorPerDay: number;
  perDay: number;
  // Empty means the same host as the request.
  allowedOrigins: string[];
  // 0 uses the socket address, 1 the last X-Forwarded-For entry, and so on.
  trustedProxyHops: number;
};

const int = (value: string | undefined, fallback: number) => {
  if (value === undefined || value.trim() === '') return fallback;
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

export function readGuardConfig(env: Record<string, string | undefined>): GuardConfig {
  return {
    perMinute: int(env.RATE_LIMIT_PER_MINUTE, 10),
    perVisitorPerDay: int(env.RATE_LIMIT_PER_VISITOR_DAY, 60),
    perDay: int(env.RATE_LIMIT_PER_DAY, 300),
    allowedOrigins: (env.ALLOWED_ORIGINS ?? '')
      .split(',')
      .map((o) => o.trim().replace(/\/$/, ''))
      .filter(Boolean),
    trustedProxyHops: int(env.TRUSTED_PROXY_HOPS, 0),
  };
}

// Takes the entry the nearest trusted proxy added, so a client cannot fake it.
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

type GuardResult = { ok: true } | { ok: false; status: number; error: string; retryAfter?: number };

export const secondsToMidnightUtc = (now: number) => {
  const midnight = Date.parse(`${new Date(now).toISOString().slice(0, 10)}T00:00:00Z`) + 86_400_000;
  return Math.max(1, Math.ceil((midnight - now) / 1000));
};

export class RateLimiter {
  private perVisitor = new Map<string, number[]>();
  private visitorDay = new Map<string, number>();
  private day = '';
  private dayCount = 0;
  private lastSweep = 0;

  constructor(private now: () => number = Date.now) {}

  check(ip: string, config: GuardConfig): GuardResult {
    const now = this.now();

    const today = new Date(now).toISOString().slice(0, 10);
    if (today !== this.day) {
      this.day = today;
      this.dayCount = 0;
      this.visitorDay.clear();
    }
    if (config.perDay > 0 && this.dayCount >= config.perDay) {
      return {
        ok: false,
        status: 429,
        error: 'The copilot has reached its daily limit. Please try again tomorrow.',
        retryAfter: secondsToMidnightUtc(now),
      };
    }

    const visitorCount = this.visitorDay.get(ip) ?? 0;
    if (config.perVisitorPerDay > 0 && visitorCount >= config.perVisitorPerDay) {
      return {
        ok: false,
        status: 429,
        error: 'You have reached the daily limit for this demo. Please come back tomorrow.',
        retryAfter: secondsToMidnightUtc(now),
      };
    }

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
    this.visitorDay.set(ip, visitorCount + 1);
    return { ok: true };
  }

  private sweep(now: number) {
    if (now - this.lastSweep < 60_000) return;
    this.lastSweep = now;
    for (const [ip, hits] of this.perVisitor) {
      if (hits[hits.length - 1] <= now - 60_000) this.perVisitor.delete(ip);
    }
  }
}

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
