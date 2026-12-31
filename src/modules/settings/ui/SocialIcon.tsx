import {
  IconBrandBehance,
  IconBrandBluesky,
  IconBrandDiscord,
  IconBrandDribbble,
  IconBrandFacebook,
  IconBrandGithub,
  IconBrandGitlab,
  IconBrandInstagram,
  IconBrandLinkedin,
  IconBrandMastodon,
  IconBrandMedium,
  IconBrandPinterest,
  IconBrandReddit,
  IconBrandSlack,
  IconBrandSnapchat,
  IconBrandSpotify,
  IconBrandTelegram,
  IconBrandThreads,
  IconBrandTiktok,
  IconBrandTwitch,
  IconBrandVimeo,
  IconBrandWhatsapp,
  IconBrandX,
  IconBrandYoutube,
  IconCalendar,
  IconLink,
  IconMail,
  IconMicrophone,
  IconRss,
  IconShoppingBag,
  IconStar,
  IconWorld,
} from '@tabler/icons-react'
import type { ElementType } from 'react'
import type { LinkIcon, SocialNetwork } from '../model/social-links'

const ICONS: Record<SocialNetwork | LinkIcon, ElementType> = {
  twitter: IconBrandX,
  facebook: IconBrandFacebook,
  instagram: IconBrandInstagram,
  linkedin: IconBrandLinkedin,
  youtube: IconBrandYoutube,
  tiktok: IconBrandTiktok,
  whatsapp: IconBrandWhatsapp,
  telegram: IconBrandTelegram,
  discord: IconBrandDiscord,
  threads: IconBrandThreads,
  github: IconBrandGithub,
  bluesky: IconBrandBluesky,
  mastodon: IconBrandMastodon,
  pinterest: IconBrandPinterest,
  reddit: IconBrandReddit,
  twitch: IconBrandTwitch,
  snapchat: IconBrandSnapchat,
  spotify: IconBrandSpotify,
  vimeo: IconBrandVimeo,
  medium: IconBrandMedium,
  slack: IconBrandSlack,
  gitlab: IconBrandGitlab,
  dribbble: IconBrandDribbble,
  behance: IconBrandBehance,
  link: IconLink,
  globe: IconWorld,
  calendar: IconCalendar,
  mail: IconMail,
  rss: IconRss,
  microphone: IconMicrophone,
  shop: IconShoppingBag,
  star: IconStar,
}

/** The icon of a link, or of a network or icon by its name. Decorative: the name goes beside it. */
export function SocialIcon({
  of,
  className,
}: Readonly<{
  of:
    | SocialNetwork
    | LinkIcon
    | { platform: SocialNetwork }
    | { platform: 'custom'; icon: LinkIcon }
  className?: string
}>) {
  const name = typeof of === 'string' ? of : of.platform === 'custom' ? of.icon : of.platform
  const Icon = ICONS[name]
  return <Icon className={className} aria-hidden />
}
