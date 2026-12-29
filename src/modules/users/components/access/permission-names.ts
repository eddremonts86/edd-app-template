import { useTranslation } from 'react-i18next'
import { permissionCatalogue } from '@/modules/core/permissions'

/** Each action once; what the chat may do is a second switch of the same action. */
export const ACTIONS = [...permissionCatalogue.keys()].filter((id) => !id.startsWith('chat:'))

export const countActions = (permissions: readonly string[]) =>
  ACTIONS.filter((id) => permissions.includes(id)).length

export function usePermissionNames() {
  const { t } = useTranslation()
  const resource = (id: string) => {
    const [name] = id.replace('chat:', '').split('.')
    return t(`settings.permissions.resources.${name}`, { defaultValue: name })
  }
  const action = (id: string) => {
    const name = id.split('.')[1]
    return t(`settings.permissions.actions.${name}`, { defaultValue: name })
  }
  return {
    resource,
    action,
    /** Said only of the few that reach further than their name tells. */
    hint: (id: string) => t(`settings.permissions.hints.${id.split('.')[1]}`, { defaultValue: '' }),
    full: (id: string) => {
      const name = `${resource(id)}: ${action(id)}`
      return id.startsWith('chat:') ? `${name} (${t('settings.permissions.chat')})` : name
    },
  }
}
