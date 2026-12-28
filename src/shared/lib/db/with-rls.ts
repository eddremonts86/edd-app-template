import { sql } from 'drizzle-orm'
import { loadDb } from './load'

type DbTx = Parameters<Awaited<ReturnType<typeof loadDb>>['transaction']>[0] extends (
  tx: infer T,
) => Promise<unknown>
  ? T
  : never

export async function withRls<T>(userId: string | null, run: (tx: DbTx) => Promise<T>): Promise<T> {
  const db = await loadDb()

  return db.transaction(async (tx) => {
    // SET takes no bind parameters; set_config does, and `true` keeps it to this transaction.
    await tx.execute(sql`select set_config('app.current_user_id', ${userId ?? ''}, true)`)
    return run(tx as DbTx)
  })
}
