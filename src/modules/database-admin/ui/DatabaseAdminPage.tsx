import { IconAlertTriangle, IconDatabase, IconHistory, IconUsers } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useRouteSearch } from '@/shared/hooks/use-route-search'
import { PageHeader } from '@/shared/ui/PageHeader'
import { useDbAdminStatus } from '../api/db-admin.queries'
import { AuditTab } from './AuditTab'
import { MigrationsTab } from './MigrationsTab'
import { ProfilesTab } from './ProfilesTab'

export function DatabaseAdminPage() {
  const { t } = useTranslation()
  const { data: status, isLoading } = useDbAdminStatus()
  const [params, setParams] = useRouteSearch()

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <PageHeader
        title={t('databaseAdmin.nav.title')}
        description={t('databaseAdmin.subtitle')}
        actions={
          <Badge variant={status?.activeProfileId ? 'default' : 'secondary'}>
            {status?.activeProfileId
              ? t('databaseAdmin.status.usingOverride', 'Using override profile')
              : t('databaseAdmin.status.usingEnv', 'Using .env DATABASE_URL')}
          </Badge>
        }
      />
      {!isLoading && status && !status.encryptionAvailable ? (
        <Alert variant="destructive">
          <IconAlertTriangle className="h-4 w-4" />
          <AlertTitle>
            {t('databaseAdmin.encryptionMissing.title', 'Encryption secret missing')}
          </AlertTitle>
          <AlertDescription>
            {t(
              'databaseAdmin.encryptionMissing.body',
              'Set DB_CONFIG_SECRET (≥16 chars) in your server environment to enable secure profile storage. Writes are disabled until then.',
            )}
          </AlertDescription>
        </Alert>
      ) : null}

      <Tabs
        value={params.tab ?? 'profiles'}
        // Each tab has its own table: its search and filters do not carry over.
        onValueChange={(tab) =>
          setParams({ tab: tab === 'profiles' ? undefined : tab }, { reset: true })
        }
        className="flex min-h-0 flex-1 flex-col gap-6"
      >
        <TabsList variant="line" className="w-full justify-start overflow-x-auto border-b">
          <TabsTrigger value="profiles" className="flex-none px-2 md:px-3 max-md:[&_svg]:hidden">
            <IconUsers className="h-4 w-4" />
            {t('databaseAdmin.tabs.profiles', 'Profiles')}
          </TabsTrigger>
          <TabsTrigger value="migrations" className="flex-none px-2 md:px-3 max-md:[&_svg]:hidden">
            <IconDatabase className="h-4 w-4" />
            {t('databaseAdmin.tabs.migrations', 'Migrations')}
          </TabsTrigger>
          <TabsTrigger value="audit" className="flex-none px-2 md:px-3 max-md:[&_svg]:hidden">
            <IconHistory className="h-4 w-4" />
            {t('databaseAdmin.tabs.audit', 'Audit log')}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="profiles" className="min-h-0 flex flex-1 flex-col">
          <ProfilesTab encryptionAvailable={status?.encryptionAvailable ?? false} />
        </TabsContent>
        <TabsContent value="migrations" className="min-h-0 flex flex-1 flex-col">
          <MigrationsTab />
        </TabsContent>
        <TabsContent value="audit" className="min-h-0 flex flex-1 flex-col">
          <AuditTab />
        </TabsContent>
      </Tabs>
    </div>
  )
}
