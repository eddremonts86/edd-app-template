import type { QueryClient } from '@tanstack/react-query'
import { createLocalCollection, perQueryClient } from '@/shared/ui/tables'
import type { MigrationStatus } from '../model/migration'
import type { DbProfile } from '../model/profile'
import {
  deleteDbProfileFn,
  getDbAuditLogFn,
  listDbMigrationsFn,
  listDbProfilesFn,
} from './db-admin.fn'

export type AuditRow = Awaited<ReturnType<typeof getDbAuditLogFn>>[number] & { actor: string }
export type MigrationRow = MigrationStatus & { id: string; state: 'applied' | 'pending' }
export type ProfileRow = DbProfile & { target: string }

export const auditCollection = perQueryClient((queryClient: QueryClient) =>
  createLocalCollection<AuditRow>({
    queryClient,
    queryKey: ['database-admin', 'audit', 'table'],
    fetchRows: async () =>
      (await getDbAuditLogFn()).map((entry) => ({
        ...entry,
        actor: entry.actorEmail ?? entry.actorUserId ?? '—',
      })),
  }),
)

/** One list per target connection; `profileId` is empty for the `.env` database. */
export const migrationsCollection = perQueryClient((queryClient: QueryClient, profileId) =>
  createLocalCollection<MigrationRow>({
    queryClient,
    queryKey: ['database-admin', 'migrations', profileId, 'table'],
    fetchRows: async () =>
      (await listDbMigrationsFn({ data: { profileId: profileId || null } })).map((migration) => ({
        ...migration,
        id: migration.file,
        state: migration.applied ? ('applied' as const) : ('pending' as const),
      })),
  }),
)

export const profilesCollection = perQueryClient((queryClient: QueryClient) =>
  createLocalCollection<ProfileRow>({
    queryClient,
    queryKey: ['database-admin', 'profiles', 'table'],
    fetchRows: async () =>
      (await listDbProfilesFn()).map((profile) => ({
        ...profile,
        target: profile.host
          ? `${profile.host}:${profile.port ?? 5432}/${profile.database ?? ''}`
          : (profile.connectionUrl ?? '—'),
      })),
    remove: async (id) => {
      await deleteDbProfileFn({ data: { id } })
      void queryClient.invalidateQueries({ queryKey: ['database-admin'] })
    },
  }),
)
