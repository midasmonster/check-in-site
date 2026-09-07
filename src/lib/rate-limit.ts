import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/env';
import { hmacShort } from '@/lib/hash';

/**
 * Fixed-window rate limiting.
 *
 * The durable counter lives in Postgres (`public.consume_rate_limit`) so the
 * limit holds across every serverless instance rather than per-lambda. An
 * in-process map is kept as a backstop for the case where the database is
 * unreachable, so an outage degrades to per-instance limiting instead of to no
 * limiting at all.
 *
 * Bucket keys are HMAC'd before they leave this module: the rate_limits table
 * never contains a raw IP address or email address.
 */

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
  /** Seconds the caller should wait. Sent as `Retry-After`. */
  retryAfter: number;
};

export type RateLimitRule = {
  /** Human-readable name; becomes part of the bucket key. */
  name: string;
  limit: number;
  windowSeconds: number;
};

/**
 * Central policy table. Every limited endpoint references a rule here rather
 * than inventing its own numbers.
 */
export const RATE_LIMITS = {
  /**
   * Volumetric guard on the application endpoint. Consumed by EVERY request,
   * including malformed ones, so a scripted client cannot probe for free.
   * Generous enough that a person correcting a few validation errors never
   * meets it.
   */
  applicationAttempt: {
    name: 'application:attempt',
    limit: 30,
    windowSeconds: 60 * 60,
  },
  /**
   * Actual submissions - deliberately tight. Consumed only once a request has
   * passed validation, so a mistyped email never costs someone their budget.
   */
  applicationSubmit: {
    name: 'application:submit',
    limit: 3,
    windowSeconds: 60 * 60,
  },
  /** Slower ceiling so a single origin cannot grind away all day. */
  applicationSubmitDaily: {
    name: 'application:submit:daily',
    limit: 8,
    windowSeconds: 60 * 60 * 24,
  },
  /** Status lookups - the main enumeration surface. */
  statusLookup: {
    name: 'application:status',
    limit: 8,
    windowSeconds: 60 * 10,
  },
  statusLookupDaily: {
    name: 'application:status:daily',
    limit: 40,
    windowSeconds: 60 * 60 * 24,
  },
  /** Admin sign-in attempts, per origin. */
  adminLogin: {
    name: 'admin:login',
    limit: 6,
    windowSeconds: 60 * 15,
  },
  /** Admin sign-in attempts, per account - blunts credential stuffing. */
  adminLoginAccount: {
    name: 'admin:login:account',
    limit: 8,
    windowSeconds: 60 * 30,
  },
  /**
   * The scheduled sync endpoint. Generous relative to a once-daily schedule,
   * tight enough that a leaked CRON_SECRET cannot be used to hammer Meta.
   */
  scheduledSync: {
    name: 'cron:instagram',
    limit: 4,
    windowSeconds: 60 * 60,
  },
  /** Manual "Sync Instagram Now". */
  manualSync: {
    name: 'admin:instagram:sync',
    limit: 4,
    windowSeconds: 60 * 15,
  },
  /** Blanket ceiling for authenticated admin mutations. */
  adminMutation: {
    name: 'admin:mutation',
    limit: 120,
    windowSeconds: 60,
  },
  /** CSV export is expensive; keep it modest. */
  adminExport: {
    name: 'admin:export',
    limit: 6,
    windowSeconds: 60 * 10,
  },
  /**
   * Housekeeping and the email retry worker. Runs every 15 minutes on
   * schedule, so this allows a handful of extra manual runs and no more.
   */
  scheduledMaintenance: {
    name: 'cron:maintenance',
    limit: 8,
    windowSeconds: 60 * 15,
  },
} as const satisfies Record<string, RateLimitRule>;

/* -------------------------------------------------------------------------- */
/* In-process fallback                                                        */
/* -------------------------------------------------------------------------- */

type MemoryEntry = { hits: number; expiresAt: number };
const memory = new Map<string, MemoryEntry>();
const MEMORY_MAX_KEYS = 5000;

function consumeInMemory(
  bucket: string,
  limit: number,
  windowSeconds: number
): RateLimitResult {
  const now = Date.now();
  const existing = memory.get(bucket);

  if (memory.size > MEMORY_MAX_KEYS) {
    for (const [key, entry] of memory) {
      if (entry.expiresAt <= now) memory.delete(key);
    }
    // Still oversized after pruning: drop the oldest half rather than grow.
    if (memory.size > MEMORY_MAX_KEYS) {
      let removed = 0;
      const target = Math.floor(memory.size / 2);
      for (const key of memory.keys()) {
        memory.delete(key);
        if (++removed >= target) break;
      }
    }
  }

  const entry =
    existing && existing.expiresAt > now
      ? { hits: existing.hits + 1, expiresAt: existing.expiresAt }
      : { hits: 1, expiresAt: now + windowSeconds * 1000 };

  memory.set(bucket, entry);

  return {
    allowed: entry.hits <= limit,
    remaining: Math.max(limit - entry.hits, 0),
    resetAt: new Date(entry.expiresAt),
    retryAfter: Math.max(Math.ceil((entry.expiresAt - now) / 1000), 1),
  };
}

/* -------------------------------------------------------------------------- */

/**
 * Consumes one unit from a rate limit bucket.
 *
 * @param rule       a rule from RATE_LIMITS
 * @param identifier the subject being limited (IP, account, admin id). It is
 *                   hashed before it reaches storage.
 */
export async function consumeRateLimit(
  rule: RateLimitRule,
  identifier: string
): Promise<RateLimitResult> {
  const bucket = `${rule.name}:${await hmacShort(`${rule.name}|${identifier}`, 40)}`;

  if (!isSupabaseConfigured()) {
    return consumeInMemory(bucket, rule.limit, rule.windowSeconds);
  }

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase.rpc('consume_rate_limit', {
      p_bucket: bucket,
      p_limit: rule.limit,
      p_window_seconds: rule.windowSeconds,
    });

    if (error || !data || data.length === 0) {
      throw error ?? new Error('empty rate limit response');
    }

    const row = data[0]!;
    const resetAt = new Date(row.reset_at);

    return {
      allowed: row.allowed,
      remaining: row.remaining,
      resetAt,
      retryAfter: Math.max(
        Math.ceil((resetAt.getTime() - Date.now()) / 1000),
        1
      ),
    };
  } catch {
    // Never surface the reason: a rate limiter failing must not become an
    // information leak. Fall back to the per-instance limiter.
    return consumeInMemory(bucket, rule.limit, rule.windowSeconds);
  }
}

/**
 * Applies several rules at once (for example a burst limit and a daily
 * ceiling). All rules are consumed so a caller cannot dodge the slower limit by
 * tripping the faster one first. The most restrictive outcome is returned.
 */
export async function consumeRateLimits(
  entries: { rule: RateLimitRule; identifier: string }[]
): Promise<RateLimitResult> {
  if (entries.length === 0) {
    throw new Error('consumeRateLimits requires at least one rule');
  }

  const results = await Promise.all(
    entries.map(({ rule, identifier }) => consumeRateLimit(rule, identifier))
  );

  const blocked = results.filter((result) => !result.allowed);
  if (blocked.length === 0) {
    return results.reduce((worst, result) =>
      result.remaining < worst.remaining ? result : worst
    );
  }

  return blocked.reduce((worst, result) =>
    result.retryAfter > worst.retryAfter ? result : worst
  );
}
