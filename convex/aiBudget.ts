// Pure budget math shared by the Convex ledger and the Next.js server.
// No Convex imports, so tests can load it directly.

export const DEFAULT_DAILY_TOKEN_CAP = 1_000_000;

// Rough token count for budgeting: ~4 characters per token.
export function estimateTokens(text: string) {
  return Math.ceil(text.length / 4);
}

// Calendar day in New York, e.g. "2026-10-30"; the shared budget resets at local midnight.
export function budgetDay(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

// Seconds until the next New York midnight (good enough across DST changes for a Retry-After hint).
export function secondsUntilReset(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hourCycle: "h23", hour: "numeric", minute: "numeric", second: "numeric" }).formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return Math.max(1, 86_400 - (get("hour") * 3600 + get("minute") * 60 + get("second")));
}

// A call may start only if its worst-case estimate fits in what is left today.
export function fitsBudget(used: number, estimate: number, cap: number) {
  return used + estimate <= cap;
}

// After the call, replace the reservation with what was actually used.
export function settleTokens(used: number, estimate: number, actual: number) {
  return Math.max(0, used - estimate + Math.max(0, actual));
}
