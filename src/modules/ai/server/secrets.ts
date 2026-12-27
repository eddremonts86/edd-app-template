/** Stands for a key the server holds: what the browser gets, and sends back to keep it. */
export const KEY_MASK = '••••••••'

const KEY_FIELDS = ['apiKey', 'token'] as const

type Keyed = { baseUrl?: string; apiKey?: string; token?: string }

/** A copy with every `apiKey` and `token`, at any depth, replaced by the mask. */
export function maskKeys<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (name, entry) =>
      (KEY_FIELDS as readonly string[]).includes(name) && entry ? KEY_MASK : entry,
    ),
  ) as T
}

/**
 * Puts the saved keys back where the browser sent the mask. Only for the address
 * they are configured for: with another one, the key has to be typed again.
 */
export function restoreKeys<T extends Keyed>(
  incoming: T,
  saved: Keyed | undefined,
  configuredUrl: string | undefined,
): T {
  const result: T = { ...incoming }
  for (const field of KEY_FIELDS) {
    const value = incoming[field]
    if (typeof value !== 'string' || !value) continue
    if (!/^•+$/.test(value)) result[field] = value.replaceAll('•', '')
    else result[field] = incoming.baseUrl === configuredUrl ? (saved?.[field] ?? '') : ''
  }
  return result
}

/**
 * Whether the server may be asked to call this address. Providers often run on
 * this machine or the local network, so only link-local and cloud metadata
 * addresses are refused.
 */
export function isAllowedProviderUrl(value: unknown): boolean {
  try {
    const { protocol, hostname } = new URL(String(value))
    if (protocol !== 'http:' && protocol !== 'https:') return false
    return !/^(169\.254\.|\[fe80:|\[::ffff:a9fe:|\[fd00:ec2:|metadata\.google\.internal\.?$)/.test(
      hostname,
    )
  } catch {
    return false
  }
}
