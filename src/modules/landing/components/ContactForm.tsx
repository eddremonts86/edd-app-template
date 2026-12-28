'use client'

import { Send } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { contactMessageInputSchema, useCreateContactMessage } from '@/modules/contact-messages'
import { toast } from '@/shared/lib/toast'
import { useAppForm } from '@/shared/ui/form'

type ContactProjectType = 'saas' | 'landing' | 'webapp'

interface ContactFormProps {
  onSubmit?: (data: { email: string; projectType: ContactProjectType; message?: string }) => void
}

export function ContactForm({ onSubmit }: ContactFormProps) {
  const { t } = useTranslation()
  const createContactMessage = useCreateContactMessage()
  // The server's rules, with the message in the visitor's language.
  const schema = contactMessageInputSchema.extend({
    email: z.email(t('validation.invalidEmail')),
    // The textarea always holds a string.
    message: z.string().trim().max(3000),
  })

  const form = useAppForm({
    defaultValues: { email: '', projectType: 'saas' as ContactProjectType, message: '' },
    validators: { onChange: schema },
    onSubmit: async ({ value }) => {
      const data = { ...value, message: value.message.trim() || undefined }
      try {
        await createContactMessage.mutateAsync(data)

        onSubmit?.(data)
        form.reset()

        toast.success(t('home.contact.form.messages.successTitle'), {
          description: t('home.contact.form.messages.successDescription'),
        })
      } catch (error) {
        toast.error(t('home.contact.form.messages.errorTitle'), {
          description:
            error instanceof Error
              ? error.message
              : t('home.contact.form.messages.errorDescription'),
        })
      }
    },
  })

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
      className="relative z-10 space-y-6"
      noValidate
    >
      <form.AppField name="email">
        {(field) => (
          <field.TextField
            type="email"
            required
            autoComplete="email"
            inputMode="email"
            enterKeyHint="next"
            label={t('home.contact.form.email.label')}
            placeholder={t('home.contact.form.email.placeholder')}
            inputClassName="bg-background/50 transition-colors focus:bg-background"
          />
        )}
      </form.AppField>

      <form.AppField name="projectType">
        {(field) => (
          <field.SelectField
            label={t('home.contact.form.projectType.label', 'Project type')}
            triggerClassName="bg-background/50 transition-colors focus:bg-background"
            options={[
              {
                value: 'saas',
                label: t('home.contact.form.projectType.options.saas', 'SaaS product'),
              },
              {
                value: 'landing',
                label: t('home.contact.form.projectType.options.landing', 'Marketing landing page'),
              },
              {
                value: 'webapp',
                label: t(
                  'home.contact.form.projectType.options.webapp',
                  'Internal web application',
                ),
              },
            ]}
          />
        )}
      </form.AppField>

      <form.AppField name="message">
        {(field) => (
          <field.TextField
            multiline
            maxLength={3000}
            enterKeyHint="send"
            label={t('home.contact.form.message.label')}
            labelClassName="text-muted-foreground"
            placeholder={t('home.contact.form.message.placeholder')}
            inputClassName="min-h-30 bg-background/50 transition-colors focus:bg-background"
          />
        )}
      </form.AppField>

      <form.AppForm>
        <form.SubmitButton
          disabled={createContactMessage.isPending}
          className="group w-full gap-2 py-6 text-base font-semibold transition-all hover:shadow-lg hover:shadow-primary/20"
        >
          {t('home.contact.form.submit')}
          <Send className="h-4 w-4 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
        </form.SubmitButton>
      </form.AppForm>
    </form>
  )
}
