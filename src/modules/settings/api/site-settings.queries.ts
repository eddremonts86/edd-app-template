import { useTranslation } from 'react-i18next'
import { useTQMutation, useTQuery } from '@/shared/lib/query'
import type { SocialLink } from '../model/social-links'
import { getSocialLinksFn, updateSocialLinksFn } from './site-settings.fn'

export const siteSettingsKeys = {
  all: ['site-settings'] as const,
  socialLinks: () => [...siteSettingsKeys.all, 'social-links'] as const,
}

export const useSocialLinks = () =>
  useTQuery(siteSettingsKeys.socialLinks(), () => getSocialLinksFn(), { cache: 'standard' })

export function useUpdateSocialLinks() {
  const { t } = useTranslation()
  return useTQMutation(
    ['site-settings', 'update-social-links'],
    (links: SocialLink[]) => updateSocialLinksFn({ data: links }),
    {
      invalidateKeys: [siteSettingsKeys.all],
      successMessage: t('settings.socialLinks.saved'),
    },
  )
}
