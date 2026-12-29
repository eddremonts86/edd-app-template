import type { AuditEntry } from '@/modules/ai/audit'

export type AuditLog = AuditEntry

const WEEK_MS = 7 * 86_400_000

export interface LogSummary {
  questions: number
  failed: number
  /** Answered in full, slowest provider first. A failure is quick and would flatter the average. */
  averages: Array<{ providerId: string; ms: number }>
}

/** The last 7 days. Entries without a language are changes to the settings, not questions. */
export function summarizeLogs(logs: AuditLog[], now = Date.now()): LogSummary {
  const questions = logs.filter(
    (log) => log.locale && now - new Date(log.timestamp).getTime() <= WEEK_MS,
  )
  const times = new Map<string, number[]>()
  for (const { providerId, status, durationMs } of questions) {
    if (status !== 'ok' || durationMs === undefined) continue
    times.set(providerId, [...(times.get(providerId) ?? []), durationMs])
  }
  return {
    questions: questions.length,
    failed: questions.filter((log) => log.status === 'error').length,
    averages: [...times]
      .map(([providerId, all]) => ({
        providerId,
        ms: all.reduce((sum, ms) => sum + ms, 0) / all.length,
      }))
      .sort((left, right) => right.ms - left.ms),
  }
}

export const formatSeconds = (ms: number, locale: string) =>
  new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: 'second',
    maximumFractionDigits: 1,
  }).format(ms / 1000)
