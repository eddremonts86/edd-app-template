import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { toast } from '@/shared/lib/toast'
import { useAppForm } from '@/shared/ui/form'
import { useSaveDbProfile, useTestDbConnection } from '../api/db-admin.queries'
import { type DbProfile, type DbProfileInput, dbProfileInputSchema } from '../model/profile'

interface ProfileFormSheetProps {
  mode: 'create' | 'edit'
  profile?: DbProfile
  onDone: () => void
  onCancel: () => void
}

type FormState = {
  name: string
  label: string
  connectionUrl: string
  host: string
  port: string
  database: string
  user: string
  password: string
  schema: string
  ssl: 'none' | 'disable' | 'require' | 'verify-full'
  poolMax: string
}

function initialFromProfile(profile?: DbProfile): FormState {
  return {
    name: profile?.name ?? '',
    label: profile?.label ?? '',
    connectionUrl: profile?.connectionUrl ?? '',
    host: profile?.host ?? '',
    port: profile?.port ? String(profile.port) : '',
    database: profile?.database ?? '',
    user: profile?.user ?? '',
    password: '',
    schema: profile?.schema ?? '',
    ssl: profile?.ssl ?? 'none',
    poolMax: profile?.poolMax ? String(profile.poolMax) : '',
  }
}

function buildInput(state: FormState, id?: string): DbProfileInput | null {
  const port = state.port ? Number(state.port) : undefined
  const poolMax = state.poolMax ? Number(state.poolMax) : undefined
  const candidate = {
    id,
    name: state.name.trim(),
    label: state.label.trim(),
    driver: 'postgres' as const,
    connectionUrl: state.connectionUrl.trim() || undefined,
    host: state.host.trim() || undefined,
    port,
    database: state.database.trim() || undefined,
    user: state.user.trim() || undefined,
    password: state.password || undefined,
    schema: state.schema.trim() || undefined,
    ssl: state.ssl === 'none' ? undefined : state.ssl,
    poolMax,
  }
  const parsed = dbProfileInputSchema.safeParse(candidate)
  return parsed.success ? parsed.data : null
}

export function ProfileFormSheet({
  mode,
  profile,
  onDone,
  onCancel,
}: Readonly<ProfileFormSheetProps>) {
  const { t } = useTranslation()
  const [error, setError] = React.useState<string | null>(null)

  const saveMutation = useSaveDbProfile()
  const testMutation = useTestDbConnection()

  // The values are the typed text; the schema applies to what buildInput makes of it.
  const readInput = (values: FormState) => {
    const input = buildInput(values, profile?.id)
    setError(
      input
        ? null
        : t(
            'databaseAdmin.form.invalid',
            'Provide a name, label, and either a connectionUrl or host+database.',
          ),
    )
    return input
  }

  const form = useAppForm({
    defaultValues: initialFromProfile(profile),
    onSubmit: async ({ value }) => {
      const input = readInput(value)
      if (!input) return
      await saveMutation.mutateAsync(input)
      onDone()
    },
  })

  const handleTest = async () => {
    const input = readInput(form.state.values)
    if (!input) return
    const result = await testMutation.mutateAsync(input)
    if (result.ok) {
      toast.success(
        t('databaseAdmin.test.success', 'Connection OK ({{ms}}ms)', { ms: result.latencyMs }),
        { description: result.serverVersion ?? undefined },
      )
    } else {
      toast.error(t('databaseAdmin.test.failed', 'Connection failed'), {
        description: result.error ?? undefined,
      })
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
      className="space-y-5"
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <form.AppField name="label">
          {(field) => (
            <field.TextField
              label={t('databaseAdmin.fields.label', 'Label')}
              placeholder="Production Supabase"
              required
            />
          )}
        </form.AppField>
        <form.AppField name="name">
          {(field) => (
            <field.TextField
              label={t('databaseAdmin.fields.name', 'Slug')}
              placeholder="prod-supabase"
              required
              disabled={mode === 'edit'}
            />
          )}
        </form.AppField>
      </div>

      <form.AppField name="connectionUrl">
        {(field) => (
          <field.TextField
            label={t('databaseAdmin.fields.connectionUrl', 'Connection URL (optional)')}
            placeholder="postgres://user:pass@host:5432/db?sslmode=require"
            autoComplete="off"
            description={t(
              'databaseAdmin.form.urlOrParts',
              'Provide either a full URL or the discrete fields below.',
            )}
          />
        )}
      </form.AppField>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <form.AppField name="host">
          {(field) => (
            <field.TextField
              label={t('databaseAdmin.fields.host', 'Host')}
              className="md:col-span-2"
            />
          )}
        </form.AppField>
        <form.AppField name="port">
          {(field) => (
            <field.TextField
              type="number"
              label={t('databaseAdmin.fields.port', 'Port')}
              placeholder="5432"
            />
          )}
        </form.AppField>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <form.AppField name="database">
          {(field) => <field.TextField label={t('databaseAdmin.fields.database', 'Database')} />}
        </form.AppField>
        <form.AppField name="user">
          {(field) => <field.TextField label={t('databaseAdmin.fields.user', 'User')} />}
        </form.AppField>
        <form.AppField name="password">
          {(field) => (
            <field.TextField
              type="password"
              label={t('databaseAdmin.fields.password', 'Password')}
              placeholder={mode === 'edit' ? '••••• (unchanged)' : ''}
              autoComplete="new-password"
            />
          )}
        </form.AppField>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <form.AppField name="schema">
          {(field) => (
            <field.TextField
              label={t('databaseAdmin.fields.schema', 'Schema')}
              placeholder="public"
            />
          )}
        </form.AppField>
        <form.AppField name="ssl">
          {(field) => (
            <field.SelectField
              label={t('databaseAdmin.fields.ssl', 'SSL mode')}
              options={[
                { value: 'none', label: t('common.none', 'None') },
                { value: 'disable', label: 'disable' },
                { value: 'require', label: 'require' },
                { value: 'verify-full', label: 'verify-full' },
              ]}
            />
          )}
        </form.AppField>
        <form.AppField name="poolMax">
          {(field) => (
            <field.TextField
              type="number"
              label={t('databaseAdmin.fields.poolMax', 'Pool max')}
              placeholder="10"
            />
          )}
        </form.AppField>
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="flex items-center justify-between pt-2">
        <Button
          type="button"
          variant="outline"
          onClick={handleTest}
          disabled={testMutation.isPending}
        >
          {testMutation.isPending
            ? t('databaseAdmin.actions.testing', 'Testing…')
            : t('databaseAdmin.actions.test', 'Test connection')}
        </Button>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" onClick={onCancel}>
            {t('common.cancel')}
          </Button>
          <form.AppForm>
            <form.SubmitButton disabled={saveMutation.isPending}>
              {saveMutation.isPending ? t('common.saving', 'Saving…') : t('common.save')}
            </form.SubmitButton>
          </form.AppForm>
        </div>
      </div>
    </form>
  )
}
