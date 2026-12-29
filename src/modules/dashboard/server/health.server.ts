import { sql } from 'drizzle-orm'
import { getAllAiConfigs, getProviderStatuses, getChromaClient } from '@/modules/ai/server'
import { loadDb } from '@/shared/lib/db/load'
import { migrationName, type ServiceHealth } from '../model/system'

const SEARCH_TIMEOUT_MS = 2000

// Known when the app is built: the files themselves are not deployed with it.
const MIGRATIONS = Object.keys(
  import.meta.glob(['/drizzle/*.sql', '/src/modules/*/migrations/*.sql'], { query: '?raw' }),
).map(migrationName)

async function checkDatabase(): Promise<ServiceHealth> {
  const start = Date.now()
  try {
    const db = await loadDb()
    await db.execute(sql`select 1`)
    return { kind: 'database', state: 'ok', latencyMs: Date.now() - start }
  } catch {
    return { kind: 'database', state: 'error' }
  }
}

async function checkMigrations(): Promise<ServiceHealth> {
  try {
    const db = await loadDb()
    const rows = await db.execute<{ name: string }>(sql`select name from __migrations`)
    const applied = new Set([...rows].map(({ name }) => name))
    const pending = MIGRATIONS.filter((name) => !applied.has(name))
    return { kind: 'migrations', state: pending.length > 0 ? 'warning' : 'ok', pending }
  } catch {
    return { kind: 'migrations', state: 'warning', pending: null }
  }
}

async function checkSearch(): Promise<ServiceHealth> {
  const start = Date.now()
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const client = await getChromaClient()
    await Promise.race([
      client.heartbeat(),
      new Promise((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), SEARCH_TIMEOUT_MS)
      }),
    ])
    return { kind: 'search', state: 'ok', latencyMs: Date.now() - start }
  } catch {
    // The chat answers without it, only with less to go on.
    return { kind: 'search', state: 'warning' }
  } finally {
    clearTimeout(timer)
  }
}

async function checkAi(): Promise<ServiceHealth[]> {
  const [{ activeProvider }, statuses] = await Promise.all([
    getAllAiConfigs(),
    getProviderStatuses(),
  ])
  return statuses.map(({ id, label, available, latencyMs }) => {
    const failing = id === activeProvider ? 'error' : 'off'
    return {
      kind: 'ai' as const,
      name: label,
      state: available ? 'ok' : failing,
      latencyMs: available ? latencyMs : undefined,
    }
  })
}

export async function checkServices(): Promise<ServiceHealth[]> {
  const [database, migrations, search, ai] = await Promise.all([
    checkDatabase(),
    checkMigrations(),
    checkSearch(),
    checkAi().catch((): ServiceHealth[] => [{ kind: 'ai', state: 'error' }]),
  ])
  return [database, migrations, ...ai, search]
}
