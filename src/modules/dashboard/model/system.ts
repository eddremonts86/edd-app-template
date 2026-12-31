export type ServiceState = 'ok' | 'warning' | 'error' | 'off'

export interface ServiceHealth {
  kind: 'database' | 'migrations' | 'ai' | 'search'
  /** The provider's own name, for `ai`. */
  name?: string
  /** `off`: set up or not, the app is not using it, so it is no problem. */
  state: ServiceState
  latencyMs?: number
  /** For `migrations`: the files that are not applied, or null when that cannot be told. */
  pending?: string[] | null
}

export interface SystemHealth {
  asOf: string
  services: ServiceHealth[]
}

export interface SystemFailure {
  source: string
  message: string
  occurrences: number
  firstSeenAt: string
  lastSeenAt: string
}

export const needsAttention = ({ state }: ServiceHealth) => state === 'warning' || state === 'error'

const DAY_MS = 86_400_000

export const isRecent = ({ lastSeenAt }: SystemFailure, now = Date.now()) =>
  now - new Date(lastSeenAt).getTime() < DAY_MS

/** `/drizzle/0001_a.sql` and `/src/modules/ai/migrations/001_b.sql`, as `__migrations` names them. */
export function migrationName(path: string) {
  const [, moduleId, file] = /\/modules\/([^/]+)\/migrations\/([^/]+)$/.exec(path) ?? []
  return moduleId ? `module:${moduleId}/${file}` : path.slice(path.lastIndexOf('/') + 1)
}
