import { z } from 'zod'

/** What a server-paged table asks for. Each server function adds its own `sort` and `filters`. */
export const tableQuerySchema = z.object({
  search: z.string().max(200).optional(),
  direction: z.enum(['asc', 'desc']).default('desc'),
  offset: z.number().int().min(0).default(0),
  limit: z.number().int().min(1).max(200).default(30),
})

export interface TableQuery {
  search?: string
  filters: Record<string, string>
  /** Omitted when only the total is wanted: the server applies its default order. */
  sort?: string
  direction?: 'asc' | 'desc'
  offset: number
  limit: number
}
