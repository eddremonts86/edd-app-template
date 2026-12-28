import { createFileRoute } from '@tanstack/react-router'
import { ThemesPage } from '@/modules/settings'

export const Route = createFileRoute('/_dashboard/dashboard/settings/themes')({
  head: () => ({ meta: [{ title: 'Themes · edd App Template' }] }),
  component: ThemesPage,
})
