import { z } from 'zod'

/** Networks offered by name, most used first. Adding one here also needs its icon. */
export const SOCIAL_NETWORKS = {
  twitter: 'Twitter / X',
  facebook: 'Facebook',
  instagram: 'Instagram',
  linkedin: 'LinkedIn',
  youtube: 'YouTube',
  tiktok: 'TikTok',
  whatsapp: 'WhatsApp',
  telegram: 'Telegram',
  discord: 'Discord',
  threads: 'Threads',
  github: 'GitHub',
  bluesky: 'Bluesky',
  mastodon: 'Mastodon',
  pinterest: 'Pinterest',
  reddit: 'Reddit',
  twitch: 'Twitch',
  snapchat: 'Snapchat',
  spotify: 'Spotify',
  vimeo: 'Vimeo',
  medium: 'Medium',
  slack: 'Slack',
  gitlab: 'GitLab',
  dribbble: 'Dribbble',
  behance: 'Behance',
} as const
export type SocialNetwork = keyof typeof SOCIAL_NETWORKS
export const NETWORK_IDS = Object.keys(SOCIAL_NETWORKS) as SocialNetwork[]

/** What a link of the person's own may carry: a fixed set, so no uploaded markup is ever shown. */
export const LINK_ICON_IDS = [
  'link',
  'globe',
  'calendar',
  'mail',
  'rss',
  'microphone',
  'shop',
  'star',
] as const
export type LinkIcon = (typeof LINK_ICON_IDS)[number]

/** Shown as a link to every visitor, so only a web address will do. */
const hrefSchema = z.union([z.literal(''), z.url({ protocol: /^https?$/ }).max(500)])
const shared = { label: z.string().trim().min(1).max(80), href: hrefSchema, enabled: z.boolean() }

export const socialLinkSchema = z.discriminatedUnion('platform', [
  z.object({ platform: z.enum(NETWORK_IDS), ...shared }),
  z.object({
    platform: z.literal('custom'),
    id: z.string().min(1).max(40),
    icon: z.enum(LINK_ICON_IDS),
    ...shared,
  }),
])
export type SocialLink = z.infer<typeof socialLinkSchema>
export type CustomLink = Extract<SocialLink, { platform: 'custom' }>

export const linkKey = (link: SocialLink) => (link.platform === 'custom' ? link.id : link.platform)

/** What is stored, minus what no longer passes: a bad address is emptied, a bad entry left out. */
export function parseStoredLinks(raw: unknown): SocialLink[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((entry) => {
    const whole = socialLinkSchema.safeParse(entry)
    if (whole.success) return [whole.data]
    const emptied = socialLinkSchema.safeParse({ ...entry, href: '' })
    return emptied.success ? [emptied.data] : []
  })
}

/** `x.com/me` as people type it, with the scheme it needs. */
export function completeUrl(typed: string) {
  const url = typed.trim()
  return url && !/^[a-z][a-z\d+.-]*:/i.test(url) ? `https://${url}` : url
}

export const isWebUrl = (href: string) => href !== '' && hrefSchema.safeParse(href).success
