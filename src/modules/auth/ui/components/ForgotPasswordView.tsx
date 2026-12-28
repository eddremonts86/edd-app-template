import { useQuery } from '@tanstack/react-query'
import { MailCheck } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { getPasswordResetAvailability } from '@/shared/lib/auth/app-auth.functions'
import { authClient } from '@/shared/lib/auth/better-auth-client'
import { useAppForm } from '@/shared/ui/form'

export function ForgotPasswordView({ onBack }: Readonly<{ onBack: () => void }>) {
  const { t } = useTranslation()
  const availability = useQuery({
    queryKey: ['auth', 'password-reset-availability'],
    queryFn: () => getPasswordResetAvailability(),
  })
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  const form = useAppForm({
    defaultValues: { email: '' },
    validators: { onChange: z.object({ email: z.email(t('validation.invalidEmail')) }) },
    onSubmit: async ({ value }) => {
      setFailed(false)
      // The server answers the same whether or not the account exists.
      const { error } = await authClient.requestPasswordReset({
        email: value.email,
        redirectTo: '/auth/reset-password',
      })
      if (error) setFailed(true)
      else setSentTo(value.email)
    },
  })

  const back = (
    <div className="text-center pt-2">
      <button
        type="button"
        onClick={onBack}
        className="text-xs font-semibold text-muted-foreground hover:text-foreground bg-transparent border-0 cursor-pointer"
      >
        {t('auth.actions.backToSignIn', 'Back to Sign in')}
      </button>
    </div>
  )

  if (availability.data?.available === false) {
    return (
      <div className="space-y-4">
        <p className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-4 text-xs leading-relaxed text-muted-foreground">
          {t('auth.forgotPassword.unavailable')}
        </p>
        {back}
      </div>
    )
  }

  if (sentTo) {
    return (
      <div
        role="status"
        className="rounded-2xl border border-primary/20 bg-primary/5 p-6 text-center space-y-4 my-2"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary mx-auto">
          <MailCheck className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <p className="font-bold text-sm text-foreground">
            {t('auth.forgotPassword.checkEmail', 'Check your email')}
          </p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t('auth.forgotPassword.sent', { email: sentTo })}
          </p>
        </div>
        <Button
          type="button"
          onClick={onBack}
          className="h-9 rounded-xl w-full text-xs font-semibold"
        >
          {t('auth.actions.backToSignIn', 'Back to Sign in')}
        </Button>
      </div>
    )
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
      noValidate
    >
      <form.AppField name="email">
        {(field) => (
          <field.TextField
            id="reset-email"
            type="email"
            autoComplete="email"
            required
            label={t('auth.labels.email', 'Email address')}
            placeholder={t('auth.placeholders.email', 'you@company.com')}
            inputClassName="h-11 rounded-xl"
          />
        )}
      </form.AppField>

      {(failed || availability.isError) && (
        <p role="alert" className="text-xs text-destructive">
          {t('auth.forgotPassword.failed')}
        </p>
      )}

      <form.AppForm>
        <form.SubmitButton
          disabled={!availability.data?.available}
          className="h-11 w-full rounded-xl bg-primary text-primary-foreground hover:bg-primary/95 transition-all flex items-center justify-center gap-2 mt-2 font-semibold"
        >
          {t('auth.actions.sendResetLink', 'Send reset link')}
        </form.SubmitButton>
      </form.AppForm>

      {back}
    </form>
  )
}
