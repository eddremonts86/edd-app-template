import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { buttonVariants } from '@/components/ui/button-variants'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/shared/utils'
import { authClient } from '@/shared/lib/auth/better-auth-client'
import {
  AUTH_SIGN_UP_MIN_PASSWORD_LENGTH,
  isStrongPassword,
} from '@/shared/lib/auth/sign-up-validation'
import { useAppForm } from '@/shared/ui/form'

/** Where the link in the reset e-mail lands. Without a token the link was not valid. */
export function ResetPasswordPage({ token }: Readonly<{ token?: string }>) {
  const { t } = useTranslation()
  const [done, setDone] = useState(false)
  const [invalid, setInvalid] = useState(false)
  const [failed, setFailed] = useState(false)

  const schema = z
    .object({
      password: z
        .string()
        .refine(
          isStrongPassword,
          t('auth.passwordWeakError', { min: AUTH_SIGN_UP_MIN_PASSWORD_LENGTH }),
        ),
      confirm: z.string(),
    })
    .refine((value) => value.password === value.confirm, {
      message: t('auth.resetPassword.mismatch'),
      path: ['confirm'],
    })

  const form = useAppForm({
    defaultValues: { password: '', confirm: '' },
    validators: { onChange: schema },
    onSubmit: async ({ value }) => {
      setFailed(false)
      const { error } = await authClient.resetPassword({ newPassword: value.password, token })
      if (!error) setDone(true)
      else if (error.code === 'INVALID_TOKEN') setInvalid(true)
      else setFailed(true)
    },
  })

  const notice = (message: string, href: string, action: string) => (
    <div className="space-y-4 text-center">
      <p role="status" className="text-sm text-muted-foreground">
        {message}
      </p>
      <a href={href} className={cn(buttonVariants(), 'w-full rounded-xl')}>
        {action}
      </a>
    </div>
  )

  const content = () => {
    if (done) {
      return notice(
        t('auth.resetPassword.done'),
        '/auth',
        t('auth.actions.backToSignIn', 'Back to Sign in'),
      )
    }
    if (!token || invalid) {
      return notice(
        t('auth.resetPassword.invalid'),
        '/auth?tab=forgot-password',
        t('auth.resetPassword.requestNew'),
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
        <form.AppField name="password">
          {(field) => (
            <field.TextField
              type="password"
              autoComplete="new-password"
              required
              label={t('auth.resetPassword.password')}
              inputClassName="h-11 rounded-xl"
            />
          )}
        </form.AppField>
        <form.AppField name="confirm">
          {(field) => (
            <field.TextField
              type="password"
              autoComplete="new-password"
              required
              label={t('auth.resetPassword.confirm')}
              inputClassName="h-11 rounded-xl"
            />
          )}
        </form.AppField>
        {failed && (
          <p role="alert" className="text-xs text-destructive">
            {t('auth.resetPassword.failed')}
          </p>
        )}
        <form.AppForm>
          <form.SubmitButton className="h-11 w-full rounded-xl font-semibold">
            {t('auth.resetPassword.submit')}
          </form.SubmitButton>
        </form.AppForm>
      </form>
    )
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
      <Card className="w-full max-w-sm rounded-2xl">
        <CardHeader>
          <CardTitle className="text-center text-xl">
            <h1>{t('auth.resetPassword.title')}</h1>
          </CardTitle>
        </CardHeader>
        <CardContent>{content()}</CardContent>
      </Card>
    </main>
  )
}
