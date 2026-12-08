export const MAX_LOGIN_ATTEMPTS = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

declare global {
  // eslint-disable-next-line no-var
  var __loginRateLimitStore: Map<string, RateLimitEntry> | undefined;
}

const store: Map<string, RateLimitEntry> =
  globalThis.__loginRateLimitStore ?? new Map<string, RateLimitEntry>();

if (!globalThis.__loginRateLimitStore) {
  globalThis.__loginRateLimitStore = store;
}

function buildKey(ip: string, staffId: string): string {
  return `${ip.trim()}:${staffId.trim().toUpperCase()}`;
}

function pruneExpired(now: number): void {
  if (store.size < 200) return;
  for (const [key, entry] of store.entries()) {
    if (entry.resetAt <= now) {
      store.delete(key);
    }
  }
}

export interface RateLimitCheckResult {
  allowed: boolean;
  remainingAttempts: number;
  retryAfterSeconds: number;
}

/**
 * Checks whether the (IP, staffId) pair is currently allowed to attempt login.
 */
export function checkLoginRateLimit(
  ip: string,
  staffId: string,
  now = Date.now()
): RateLimitCheckResult {
  pruneExpired(now);
  const key = buildKey(ip, staffId);
  const entry = store.get(key);

  if (!entry || entry.resetAt <= now) {
    if (entry) store.delete(key);
    return {
      allowed: true,
      remainingAttempts: MAX_LOGIN_ATTEMPTS,
      retryAfterSeconds: 0,
    };
  }

  if (entry.count >= MAX_LOGIN_ATTEMPTS) {
    return {
      allowed: false,
      remainingAttempts: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }

  return {
    allowed: true,
    remainingAttempts: Math.max(0, MAX_LOGIN_ATTEMPTS - entry.count),
    retryAfterSeconds: 0,
  };
}

/**
 * Records a failed login attempt for the (IP, staffId) pair.
 */
export function recordFailedLoginAttempt(
  ip: string,
  staffId: string,
  now = Date.now()
): RateLimitCheckResult {
  pruneExpired(now);
  const key = buildKey(ip, staffId);
  const existing = store.get(key);

  if (!existing || existing.resetAt <= now) {
    store.set(key, {
      count: 1,
      resetAt: now + LOGIN_WINDOW_MS,
    });
    return {
      allowed: true,
      remainingAttempts: MAX_LOGIN_ATTEMPTS - 1,
      retryAfterSeconds: 0,
    };
  }

  const nextCount = existing.count + 1;
  existing.count = nextCount;
  store.set(key, existing);

  if (nextCount >= MAX_LOGIN_ATTEMPTS) {
    return {
      allowed: false,
      remainingAttempts: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  return {
    allowed: true,
    remainingAttempts: MAX_LOGIN_ATTEMPTS - nextCount,
    retryAfterSeconds: 0,
  };
}

/**
 * Clears failed attempt counter after a successful login.
 */
export function clearLoginRateLimit(ip: string, staffId: string): void {
  store.delete(buildKey(ip, staffId));
}

/**
 * Clears all rate-limit entries (intended for automated tests).
 */
export function resetAllRateLimits(): void {
  store.clear();
}
