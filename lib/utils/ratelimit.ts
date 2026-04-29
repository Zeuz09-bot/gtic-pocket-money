// In-memory rate limiting mechanism for Phase 1
type RateLimitRecord = {
  count: number;
  resetAt: number;
};

const store = new Map<string, RateLimitRecord>();

// 15 minutes window, max 5 attempts per key
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

export function checkRateLimit(ip: string, email: string): { allowed: boolean; remainingSec: number } {
  const key = `${ip}:${email.toLowerCase()}`;
  const now = Date.now();
  const record = store.get(key);

  if (!record || now > record.resetAt) {
    // First attempt or window expired
    store.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true, remainingSec: 0 };
  }

  if (record.count >= MAX_ATTEMPTS) {
    // Blocked
    const remainingSec = Math.ceil((record.resetAt - now) / 1000);
    return { allowed: false, remainingSec };
  }

  // Allow but increment
  store.set(key, { count: record.count + 1, resetAt: record.resetAt });
  return { allowed: true, remainingSec: 0 };
}
