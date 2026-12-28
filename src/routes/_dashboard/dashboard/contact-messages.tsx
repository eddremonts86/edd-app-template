import { createFileRoute } from '@tanstack/react-router'
import { ContactMessagesPage, contactMessagesSearchSchema } from '@/modules/contact-messages'

export const Route = createFileRoute('/_dashboard/dashboard/contact-messages')({
  head: () => ({ meta: [{ title: 'Contact messages · edd App Template' }] }),
  validateSearch: contactMessagesSearchSchema,
  component: ContactMessagesPage,
})
