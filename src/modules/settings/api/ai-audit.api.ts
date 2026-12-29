import type { AuditLog } from '../model/ai-log'
import type { UsageRow } from '../model/ai-usage'

export interface AuditData {
  logs: AuditLog[]
  settings: { forceLocale?: string }
  usage: UsageRow[]
}

export async function fetchAudit(): Promise<AuditData> {
  const res = await fetch('/api/ai/audit')
  if (!res.ok) throw new Error(`/api/ai/audit responded ${res.status}`)
  return res.json()
}
