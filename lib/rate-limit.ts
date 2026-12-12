import { prisma } from "./prisma";

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface LoginAttemptRecord {
  identifier: string;
  count: number;
  windowStart: Date;
}

export interface LoginAttemptStore {
  get(identifier: string): Promise<LoginAttemptRecord | null>;
  increment(
    identifier: string,
    windowMs: number,
    nowMs: number,
  ): Promise<LoginAttemptRecord>;
  reset(identifier: string): Promise<void>;
}

const prismaAttemptStore: LoginAttemptStore = {
  async get(identifier: string): Promise<LoginAttemptRecord | null> {
    return prisma.loginAttempt.findUnique({
      where: { identifier },
      select: { identifier: true, count: true, windowStart: true },
    });
  },

  async increment(
    identifier: string,
    windowMs: number,
    nowMs: number,
  ): Promise<LoginAttemptRecord> {
    const nowDate = new Date(nowMs);
    return prisma.$transaction(async (tx) => {
      const existing = await tx.loginAttempt.findUnique({
        where: { identifier },
        select: { id: true, count: true, windowStart: true },
      });

      if (!existing || nowMs - existing.windowStart.getTime() >= windowMs) {
        return tx.loginAttempt.upsert({
          where: { identifier },
          update: { count: 1, windowStart: nowDate },
          create: { identifier, count: 1, windowStart: nowDate },
          select: { identifier: true, count: true, windowStart: true },
        });
      }

      return tx.loginAttempt.update({
        where: { identifier },
        data: { count: { increment: 1 } },
        select: { identifier: true, count: true, windowStart: true },
      });
    });
  },

  async reset(identifier: string): Promise<void> {
    await prisma.loginAttempt.deleteMany({
      where: { identifier },
    });
  },
};

export interface DbRateLimiter {
  check(identifier: string, nowMs?: number): Promise<RateLimitDecision>;
  record(identifier: string, nowMs?: number): Promise<RateLimitDecision>;
  reset(identifier: string): Promise<void>;
}

/**
 * Creates a database-backed fixed-window rate limiter using the LoginAttempt table.
 * Stores no state in process memory so limits hold across serverless instances.
 */
export function createDbRateLimiter(
  options: { windowMs: number; maxAttempts: number },
  store: LoginAttemptStore = prismaAttemptStore,
): DbRateLimiter {
  const { windowMs, maxAttempts } = options;

  function evaluate(
    record: LoginAttemptRecord | null,
    nowMs: number,
  ): RateLimitDecision {
    if (!record) {
      return {
        allowed: true,
        remaining: maxAttempts,
        retryAfterSeconds: 0,
      };
    }

    const elapsedMs = nowMs - record.windowStart.getTime();
    if (elapsedMs >= windowMs) {
      return {
        allowed: true,
        remaining: maxAttempts,
        retryAfterSeconds: 0,
      };
    }

    if (record.count >= maxAttempts) {
      const retryAfterMs = Math.max(1000, windowMs - elapsedMs);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
      };
    }

    return {
      allowed: true,
      remaining: maxAttempts - record.count,
      retryAfterSeconds: 0,
    };
  }

  return {
    async check(
      identifier: string,
      nowMs: number = Date.now(),
    ): Promise<RateLimitDecision> {
      const record = await store.get(identifier);
      return evaluate(record, nowMs);
    },

    async record(
      identifier: string,
      nowMs: number = Date.now(),
    ): Promise<RateLimitDecision> {
      const updated = await store.increment(identifier, windowMs, nowMs);
      return evaluate(updated, nowMs);
    },

    async reset(identifier: string): Promise<void> {
      await store.reset(identifier);
    },
  };
}

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

/** Limits failed sign-in attempts per IP + account name (5 per 15 min). */
export const signInAccountLimiter = createDbRateLimiter({
  windowMs: FIFTEEN_MINUTES_MS,
  maxAttempts: 5,
});

/** Limits overall sign-in requests per IP (20 per 15 min). */
export const signInIpLimiter = createDbRateLimiter({
  windowMs: FIFTEEN_MINUTES_MS,
  maxAttempts: 20,
});

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "local";
}
