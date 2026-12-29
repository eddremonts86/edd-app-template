import { bigint, date, integer, pgTable, primaryKey, text } from 'drizzle-orm/pg-core'

/**
 * Questions and tokens per day (UTC), provider and person. One row grows as the day goes by, so the
 * table stays small and nothing has to be trimmed. Totals only: no question is in here.
 *
 * The person is the app's user id, as text and not a foreign key (see billing/model/schema.ts), so
 * the totals also outlive the account.
 */
export const aiUsage = pgTable(
  'ai_usage',
  {
    day: date('day').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id').notNull(),
    questions: integer('questions').notNull().default(0),
    promptTokens: bigint('prompt_tokens', { mode: 'number' }).notNull().default(0),
    completionTokens: bigint('completion_tokens', { mode: 'number' }).notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.day, table.providerId, table.userId] })],
)
