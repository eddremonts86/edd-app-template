import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { useAppForm } from '@/shared/ui/form'
import { useCurrentUser } from '../hooks/useCurrentUser'
import type { AppRoleKey } from '../model/permissions'
import { canAssignRole, canEditUser, canSetCredentials } from '../model/permissions'
import type { User } from '../model/types'

export type UserFormValues = {
  name: string
  email: string
  avatar: string | null
  roleKey: AppRoleKey
  password?: string
}

type UserFormProps = {
  defaultValues?: Partial<User>
  onSubmit: (values: UserFormValues) => void | Promise<void>
  onCancel: () => void
  isLoading?: boolean
}

function getInitials(name: string) {
  return name
    .split(' ')
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase()
}

export function UserForm({ defaultValues, onSubmit, onCancel, isLoading }: UserFormProps) {
  const { t } = useTranslation()
  const currentUser = useCurrentUser()
  const actorRole: AppRoleKey = currentUser.roleKey
  const targetRole: AppRoleKey = defaultValues?.roleKey ?? 'user'
  const canEditRoles = currentUser.can('users.assign_role') && canEditUser(actorRole, targetRole)
  const [avatarPreview, setAvatarPreview] = React.useState(defaultValues?.avatar ?? '')

  const isCreate = !defaultValues?.id
  const targetProvider = defaultValues?.provider
  // Somebody else's password or address needs its own permission and a higher role.
  const canChangeSignIn =
    isCreate ||
    (currentUser.can('users.set_credentials') &&
      (defaultValues?.id === currentUser.syncedUserId || canSetCredentials(actorRole, targetRole)))
  const showPasswordField = isCreate || (targetProvider === 'better-auth' && canChangeSignIn)

  const schema = z.object({
    name: z.string().trim().min(1, t('validation.required')),
    email: z
      .string()
      .min(1, { message: t('validation.required'), abort: true })
      .email(t('validation.invalidEmail')),
    avatar: z.string(),
    roleKey: z.enum(['super_admin', 'admin', 'user']),
    password: z
      .string()
      .refine(
        (value) => !value.trim() || value.trim().length >= 8,
        t('users.form.passwordTooShort', 'Password must be at least 8 characters long.'),
      ),
  })

  const form = useAppForm({
    defaultValues: {
      name: defaultValues?.name ?? '',
      email: defaultValues?.email ?? '',
      avatar: defaultValues?.avatar ?? '',
      roleKey: defaultValues?.roleKey ?? 'user',
      password: '',
    },
    validators: { onChange: schema },
    onSubmit: async ({ value }) => {
      const trimmedPwd = value.password?.trim() || ''
      await onSubmit({
        name: value.name.trim(),
        email: value.email.trim(),
        avatar: value.avatar?.trim() || null,
        roleKey: value.roleKey ?? 'user',
        password: trimmedPwd || undefined,
      })
    },
  })

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        e.stopPropagation()
        void form.handleSubmit()
      }}
      className="flex flex-col h-full justify-between"
      noValidate
    >
      <div className="space-y-6">
        {/* Avatar preview */}
        <div className="flex flex-col items-center justify-center gap-2 py-4 rounded-2xl bg-muted/10 border border-dashed border-border/60">
          <Avatar className="h-20 w-20 ring-4 ring-background shadow-lg">
            <AvatarImage src={avatarPreview || undefined} />
            <AvatarFallback className="text-xl font-bold bg-primary/10 text-primary">
              {getInitials(defaultValues?.name ?? form.getFieldValue('name') ?? 'U')}
            </AvatarFallback>
          </Avatar>
          <span className="text-xs text-muted-foreground">
            {t('users.form.avatarPreview', 'Avatar Preview')}
          </span>
        </div>

        {/* Section 1: Profile Details */}
        <div className="space-y-4">
          <div className="flex flex-col gap-0.5">
            <h4 className="text-sm font-semibold text-foreground">
              {t('users.form.profileInfo', 'Profile Information')}
            </h4>
            <p className="text-[11px] text-muted-foreground">
              {t('users.form.profileInfoDesc', "Set the member's public details")}
            </p>
          </div>

          <Separator className="opacity-50" />

          <form.AppField name="name">
            {(field) => (
              <field.TextField
                label={t('users.form.nameLabel', 'Name')}
                inputClassName="bg-muted/10"
              />
            )}
          </form.AppField>

          <form.AppField name="email">
            {(field) => (
              <field.TextField
                type="email"
                label={t('users.form.emailLabel', 'Email')}
                disabled={!canChangeSignIn}
                inputClassName="bg-muted/10"
              />
            )}
          </form.AppField>
        </div>

        {/* Section 2: Permissions */}
        <div className="space-y-4 pt-2">
          <div className="flex flex-col gap-0.5">
            <h4 className="text-sm font-semibold text-foreground">
              {t('users.form.accessPermissions', 'Access Permissions')}
            </h4>
            <p className="text-[11px] text-muted-foreground">
              {t('users.form.accessPermissionsDesc', 'Define role rank inside the workspace')}
            </p>
          </div>

          <Separator className="opacity-50" />

          <form.AppField name="roleKey">
            {(field) => {
              const currentValue = field.state.value ?? 'user'
              const locked = (role: AppRoleKey) =>
                !canAssignRole(actorRole, targetRole, role) && currentValue !== role
              const showSuperAdmin =
                canAssignRole(actorRole, targetRole, 'super_admin') ||
                currentValue === 'super_admin'
              return (
                <field.SelectField
                  label={t('users.form.roleLabel', 'Role')}
                  disabled={!canEditRoles}
                  triggerClassName="bg-muted/10"
                  options={[
                    {
                      value: 'user',
                      label: t('users.form.roleUser', 'User'),
                      disabled: locked('user'),
                    },
                    {
                      value: 'admin',
                      label: t('users.form.roleAdmin', 'Admin'),
                      disabled: locked('admin'),
                    },
                    ...(showSuperAdmin
                      ? [
                          {
                            value: 'super_admin',
                            label: t('users.form.roleSuperAdmin', 'Super Admin'),
                            disabled: locked('super_admin'),
                          },
                        ]
                      : []),
                  ]}
                  description={
                    canEditRoles
                      ? t('users.form.roleHelp')
                      : t('users.form.roleLocked', 'Your role cannot change this role.')
                  }
                />
              )
            }}
          </form.AppField>
        </div>

        {/* Section 3: Credentials & Media */}
        <div className="space-y-4 pt-2">
          <div className="flex flex-col gap-0.5">
            <h4 className="text-sm font-semibold text-foreground">
              {t('users.form.visualsCredentials', 'Visuals & Credentials')}
            </h4>
            <p className="text-[11px] text-muted-foreground">
              {t('users.form.visualsCredentialsDesc', 'Set login security and custom avatar links')}
            </p>
          </div>

          <Separator className="opacity-50" />

          {/* Password (Better Auth credential) */}
          {showPasswordField && (
            <form.AppField name="password">
              {(field) => (
                <field.TextField
                  type="password"
                  autoComplete="new-password"
                  label={
                    <>
                      {t('users.form.passwordLabel', 'Password')}{' '}
                      <span className="text-muted-foreground font-normal">
                        ({t('common.optional', 'optional')})
                      </span>
                    </>
                  }
                  placeholder={
                    isCreate
                      ? t(
                          'users.form.passwordPlaceholderCreate',
                          'Leave empty for a profile-only user',
                        )
                      : t(
                          'users.form.passwordPlaceholderEdit',
                          'Leave empty to keep current password',
                        )
                  }
                  description={
                    isCreate
                      ? t(
                          'users.form.passwordHelpCreate',
                          'Provide a password to provision a login account (Better Auth). Leave empty to create a profile-only entry.',
                        )
                      : t(
                          'users.form.passwordHelpEdit',
                          'Optional. Setting a value replaces the current password.',
                        )
                  }
                  inputClassName="bg-muted/10"
                />
              )}
            </form.AppField>
          )}

          <form.AppField name="avatar">
            {(field) => (
              <field.TextField
                label={
                  <>
                    {t('users.form.avatarLabel', 'Avatar URL')}{' '}
                    <span className="text-muted-foreground font-normal">
                      ({t('common.optional', 'optional')})
                    </span>
                  </>
                }
                placeholder={t('users.form.avatarUrlPlaceholder', 'https://...')}
                inputClassName="flex-1 bg-muted/10"
                trailing={
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setAvatarPreview(field.state.value)}
                    className="shrink-0"
                  >
                    Preview
                  </Button>
                }
              />
            )}
          </form.AppField>
        </div>
      </div>

      {/* Sticky Form Footer */}
      <div className="sticky bottom-0 bg-background border-t pt-4 pb-2 mt-8 flex justify-end gap-2 shrink-0">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isLoading}>
          {t('common.cancel')}
        </Button>
        <form.AppForm>
          <form.SubmitButton disabled={isLoading}>
            {isLoading ? t('common.saving') : t('common.save')}
          </form.SubmitButton>
        </form.AppForm>
      </div>
    </form>
  )
}
