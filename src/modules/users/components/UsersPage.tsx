import { useQueryClient } from '@tanstack/react-query'
import { ClientOnly } from '@tanstack/react-router'
import { UserPlus } from 'lucide-react'
import * as React from 'react'
import { useTranslation } from 'react-i18next'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { CrudSheetBody, CrudSheetContent, CrudSheetHeader } from '@/components/ui/crud-sheet'
import { Sheet } from '@/components/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAppAuth } from '@/shared/lib/auth/app-auth'
import { toast } from '@/shared/lib/toast'
import { TablePage, TableSkeleton, useTableTotal } from '@/shared/ui/tables'
import { useCurrentUser } from '../hooks/useCurrentUser'
import { useCreateUser, useUpdateUser } from '../api/users.queries'
import { usersCollection, usersSource } from '../api/users.table'
import type { User } from '../model/types'
import { PersonAccess } from './access/PersonAccess'
import { UserForm } from './UserForm'
import { UserTable } from './UserTable'

export function UsersPage() {
  const { t } = useTranslation()
  const [isCreateOpen, setIsCreateOpen] = React.useState(false)
  const [editingUser, setEditingUser] = React.useState<User | null>(null)
  const [deletingUser, setDeletingUser] = React.useState<User | null>(null)
  const { user: currentUser } = useAppAuth()
  const { can, roleKey } = useCurrentUser()
  // The one who can change access gets it as a tab, with the role in it.
  const managesAccess = roleKey === 'super_admin'

  const queryClient = useQueryClient()
  const totalCount = useTableTotal(usersSource).data?.totalCount ?? 0

  const createMutation = useCreateUser()
  const updateMutation = useUpdateUser()

  // The form stays open on a refusal, so say why.
  const showSaveError = (error: unknown) => {
    toast.error(error instanceof Error ? error.message : t('common.unknownError'))
  }

  // Deleting a user is irreversible, so it gets a focus-trapped modal that names
  // the account — not a transient toast in the opposite corner that never says
  // which user is about to go.
  const handleDelete = React.useCallback((user: User) => setDeletingUser(user), [])

  // Locking yourself out is unrecoverable from the UI.
  const isSelf =
    !!deletingUser &&
    !!currentUser &&
    (deletingUser.authUserId === currentUser.id || deletingUser.email === currentUser.email)

  return (
    <TablePage
      title={t('users.title')}
      count={totalCount > 0 ? totalCount : undefined}
      description={t('users.subtitle')}
      actions={
        can('users.create') && (
          <Button onClick={() => setIsCreateOpen(true)} className="gap-2">
            <UserPlus className="h-4 w-4" />
            {t('users.actions.new')}
          </Button>
        )
      }
    >
      <ClientOnly fallback={<TableSkeleton rows={5} />}>
        <UserTable onEdit={setEditingUser} onDelete={handleDelete} />
      </ClientOnly>

      <Sheet open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <CrudSheetContent className="bg-background/95 shadow-2xl backdrop-blur-xl sm:max-w-2xl">
          <CrudSheetHeader
            title={t('users.sheet.createTitle')}
            description={t('users.sheet.createDescription')}
            onClose={() => setIsCreateOpen(false)}
            showPing={false}
          />
          <CrudSheetBody className="p-6">
            <UserForm
              onSubmit={async (values) => {
                try {
                  await createMutation.mutateAsync(values)
                } catch (error) {
                  return showSaveError(error)
                }
                setIsCreateOpen(false)
              }}
              onCancel={() => setIsCreateOpen(false)}
              isLoading={createMutation.isPending}
            />
          </CrudSheetBody>
        </CrudSheetContent>
      </Sheet>

      <Sheet open={!!editingUser} onOpenChange={(open) => !open && setEditingUser(null)}>
        <CrudSheetContent className="bg-background/95 shadow-2xl backdrop-blur-xl sm:max-w-2xl">
          <CrudSheetHeader
            title={t('users.sheet.editTitle')}
            description={t('users.sheet.editDescription')}
            onClose={() => setEditingUser(null)}
            showPing={false}
          />
          <CrudSheetBody className="p-6">
            {editingUser && (
              <Tabs key={editingUser.id} defaultValue="details" className="gap-6">
                {managesAccess && (
                  <TabsList>
                    <TabsTrigger value="details">{t('access.details')}</TabsTrigger>
                    <TabsTrigger value="access">{t('access.access')}</TabsTrigger>
                  </TabsList>
                )}
                <TabsContent value="details">
                  <UserForm
                    hideRole={managesAccess}
                    defaultValues={editingUser}
                    onSubmit={async (values) => {
                      try {
                        await updateMutation.mutateAsync({ id: editingUser.id, data: values })
                        setEditingUser(null)
                      } catch (error) {
                        showSaveError(error)
                      }
                    }}
                    onCancel={() => setEditingUser(null)}
                    isLoading={updateMutation.isPending}
                  />
                </TabsContent>
                {managesAccess && (
                  <TabsContent value="access">
                    <PersonAccess id={editingUser.id} />
                  </TabsContent>
                )}
              </Tabs>
            )}
          </CrudSheetBody>
        </CrudSheetContent>
      </Sheet>

      <AlertDialog open={!!deletingUser} onOpenChange={(open) => !open && setDeletingUser(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('users.confirm.deleteTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {isSelf
                ? t('users.confirm.deleteSelf')
                : t('users.confirm.deleteBody', {
                    name: deletingUser?.name ?? '',
                    email: deletingUser?.email ?? '',
                  })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              disabled={isSelf}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (!deletingUser || isSelf) return
                // Optimistic: the row goes now and comes back if the server refuses.
                usersCollection(queryClient)
                  .delete(deletingUser.id)
                  .isPersisted.promise.catch((error: unknown) =>
                    toast.error(error instanceof Error ? error.message : t('common.unknownError')),
                  )
                setDeletingUser(null)
              }}
            >
              {t('common.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </TablePage>
  )
}
