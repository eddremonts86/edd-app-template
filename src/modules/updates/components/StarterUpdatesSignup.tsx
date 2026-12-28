'use client'

import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { toast } from '@/shared/lib/toast'
import { useAppForm } from '@/shared/ui/form'
import { useStarterUpdatesSubscriptionMutation } from '../api/updates.queries'

export function StarterUpdatesSignup() {
  const { t } = useTranslation()
  const subscription = useStarterUpdatesSubscriptionMutation()

  const inputId = useId()

  const schema = z.object({
    email: z
      .string()
      .trim()
      .min(1, { message: t('updates.subscribe.errors.required'), abort: true })
      .email(t('updates.subscribe.errors.invalidEmail'))
      .max(254, t('updates.subscribe.errors.invalidEmail')),
  })

  const form = useAppForm({
    defaultValues: { email: '' },
    validators: { onChange: schema },
    onSubmit: async ({ value }) => {
      const result = await subscription.mutateAsync({ email: value.email.trim() })

      if (result.status === 'already-subscribed') {
        toast.info(t('updates.subscribe.messages.alreadyTitle'), {
          description: t('updates.subscribe.messages.alreadyDescription'),
        })
        return
      }

      toast.success(t('updates.subscribe.messages.subscribedTitle'), {
        description: t('updates.subscribe.messages.subscribedDescription'),
      })
      form.reset()
    },
  })

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
      noValidate
    >
      <form.AppField name="email">
        {(field) => (
          <field.TextField
            id={inputId}
            type="email"
            inputMode="email"
            autoComplete="email"
            enterKeyHint="send"
            required
            disabled={subscription.isPending}
            label={t('updates.subscribe.emailLabel')}
            labelClassName="sr-only"
            placeholder={t('home.footer.subscribe.placeholder')}
            inputClassName="max-w-60"
            description={t('home.footer.subscribe.note')}
            className="max-w-sm"
            trailing={
              <form.AppForm>
                <form.SubmitButton disabled={subscription.isPending}>
                  {subscription.isPending
                    ? t('updates.subscribe.actions.subscribing')
                    : t('home.footer.subscribe.button')}
                </form.SubmitButton>
              </form.AppForm>
            }
          />
        )}
      </form.AppField>
    </form>
  )
}
