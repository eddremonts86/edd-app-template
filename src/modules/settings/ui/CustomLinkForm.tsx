import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  completeUrl,
  type CustomLink,
  isWebUrl,
  LINK_ICON_IDS,
  type LinkIcon,
} from '../model/social-links'
import { SocialIcon } from './SocialIcon'

/** A link to anywhere the list of networks does not reach. */
export function CustomLinkForm({
  link,
  onDone,
}: Readonly<{ link?: CustomLink; onDone: (link: CustomLink) => void }>) {
  const { t } = useTranslation()
  const id = useId()
  const [label, setLabel] = useState(link?.label ?? '')
  const [href, setHref] = useState(link?.href ?? '')
  const [icon, setIcon] = useState<LinkIcon>(link?.icon ?? 'link')
  const [wrong, setWrong] = useState(false)

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault()
        const url = completeUrl(href)
        setHref(url)
        if (!isWebUrl(url)) {
          setWrong(true)
          document.getElementById(`${id}-href`)?.focus()
          return
        }
        if (!label.trim()) return
        onDone({
          platform: 'custom',
          id: link?.id ?? `custom-${Date.now().toString(36)}`,
          icon,
          label: label.trim(),
          href: url,
          enabled: true,
        })
      }}
    >
      <DialogHeader>
        <DialogTitle>{t('settings.socialLinks.customTitle')}</DialogTitle>
        <DialogDescription>{t('settings.socialLinks.customDesc')}</DialogDescription>
      </DialogHeader>
      <div className="space-y-2">
        <Label htmlFor={`${id}-label`}>{t('settings.socialLinks.customName')}</Label>
        <Input
          id={`${id}-label`}
          value={label}
          maxLength={80}
          required
          onChange={(event) => setLabel(event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${id}-href`}>{t('settings.socialLinks.customHref')}</Label>
        {/* Not `type="url"`: the browser would refuse `example.com` before it is completed. */}
        <Input
          id={`${id}-href`}
          inputMode="url"
          value={href}
          maxLength={500}
          placeholder="https://"
          aria-invalid={wrong}
          aria-describedby={wrong ? `${id}-error` : undefined}
          onChange={(event) => {
            setHref(event.target.value)
            setWrong(false)
          }}
        />
        {wrong && (
          <p id={`${id}-error`} className="text-sm text-destructive">
            {t('settings.socialLinks.invalid')}
          </p>
        )}
      </div>
      <div className="space-y-2">
        <h3 id={`${id}-icon`} className="text-sm font-medium">
          {t('settings.socialLinks.customIcon')}
        </h3>
        <RadioGroup
          aria-labelledby={`${id}-icon`}
          value={icon}
          onValueChange={(value) => setIcon(value as LinkIcon)}
          className="flex flex-wrap gap-2"
        >
          {LINK_ICON_IDS.map((option) => (
            <label
              key={option}
              title={t(`settings.socialLinks.icon.${option}`)}
              className="relative flex cursor-pointer rounded-lg border bg-card p-2.5 text-card-foreground has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50 has-data-checked:border-primary has-data-checked:ring-1 has-data-checked:ring-primary"
            >
              <RadioGroupItem value={option} className="absolute opacity-0" />
              <SocialIcon of={option} className="size-5" />
              <span className="sr-only">{t(`settings.socialLinks.icon.${option}`)}</span>
            </label>
          ))}
        </RadioGroup>
      </div>
      <DialogFooter>
        <Button type="submit">
          {t(link ? 'settings.socialLinks.customDone' : 'settings.socialLinks.customAdd')}
        </Button>
      </DialogFooter>
    </form>
  )
}
