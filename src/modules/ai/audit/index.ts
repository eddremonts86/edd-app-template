/** How a question ended: answered, failed, or cut off by whoever asked. */
export type AuditStatus = 'ok' | 'error' | 'stopped'

/** Why one failed. Never the provider's own message: it can name hosts, files and questions. */
export type AuditError = 'unreachable' | 'timeout' | 'limit' | 'credentials' | 'model' | 'other'

export interface AuditEntry {
  timestamp: string
  locale: string
  query: string
  providerId: string
  model: string
  /** Who asked. */
  user?: string
  /** The permissions whose data went into the prompt. */
  sources?: string[]
  /** What follows is only on questions, and only since it is recorded. */
  status?: AuditStatus
  error?: AuditError
  /** From the question to the last word of the reply. */
  durationMs?: number
  /** Only when the provider reports them. */
  promptTokens?: number
  completionTokens?: number
}

/** What was used of one provider in one day (UTC). Kept apart from this log, which is trimmed. */
export interface UsageRow {
  day: string
  providerId: string
  questions: number
  promptTokens: number
  completionTokens: number
}

// One write at a time: two replies ending together would each save the file without the other.
// ponytail: per process; a table once the app runs in more than one.
let writing: Promise<void> = Promise.resolve()

export function logAudit(entry: AuditEntry): Promise<void> {
  writing = writing.then(() => write(entry))
  return writing
}

async function write(entry: AuditEntry) {
  try {
    const fsModule = 'node:fs/promises'
    const { default: fs } = await import(/* @vite-ignore */ fsModule)
    const { resolveAiDataFilePath } = await import('@/modules/ai/server/data-paths')
    const logPath = resolveAiDataFilePath('audit-logs.json')

    // Ensure directory exists
    await fs.mkdir(logPath.slice(0, logPath.lastIndexOf('/')), { recursive: true })

    let logs: AuditEntry[] = []
    try {
      logs = JSON.parse(await fs.readFile(logPath, 'utf-8'))
    } catch {
      // File doesn't exist or is invalid, start new
    }

    // Keep only last 1000 logs
    await fs.writeFile(logPath, JSON.stringify([...logs, entry].slice(-1000), null, 2))
  } catch (error) {
    console.error('Failed to write audit log:', error)
  }
}
