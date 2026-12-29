'use client'

import { linkKey, SocialIcon } from '@/modules/settings'
import { useSocialLinks } from '@/modules/settings/api/site-settings.queries'

export function SocialLinks() {
  const { data: links, isLoading } = useSocialLinks()

  if (isLoading || !links) return null

  const enabled = links.filter((l) => l.enabled && l.href)

  return (
    <div className="mt-4 flex flex-wrap gap-4 sm:mt-0">
      {enabled.map((link) => (
        <a
          key={linkKey(link)}
          href={link.href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-muted-foreground transition-colors hover:text-primary"
          aria-label={link.label}
        >
          <SocialIcon of={link} className="h-5 w-5" />
        </a>
      ))}
    </div>
  )
}
