// ponytail: counted in this process. With several instances, each allows the limit;
// move the counter to the database or a shared store when that matters.
const usage = new Map<string, { count: number; resetAt: number }>()

/** Counts one call by `key`. Past `limit` in the window, returns the seconds left to wait. */
export function secondsToWait(key: string, limit: number, windowMs: number): number {
  const now = Date.now()
  let entry = usage.get(key)
  if (!entry || entry.resetAt <= now) {
    if (usage.size > 10_000) {
      for (const [other, { resetAt }] of usage) if (resetAt <= now) usage.delete(other)
    }
    entry = { count: 0, resetAt: now + windowMs }
    usage.set(key, entry)
  }
  return ++entry.count <= limit ? 0 : Math.ceil((entry.resetAt - now) / 1000)
}
