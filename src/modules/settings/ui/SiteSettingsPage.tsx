import { IconPencil, IconPlus, IconTrash } from '@tabler/icons-react'
import { type ReactNode, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Combobox,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
} from '@/components/ui/combobox'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/shared/lib/utils'
import { PageHeader } from '@/shared/ui/PageHeader'
import { AppLogo } from '@/shared/ui/brand/AppLogo'
import { useSocialLinks, useUpdateSocialLinks } from '../api/site-settings.queries'
import {
  completeUrl,
  type CustomLink,
  isWebUrl,
  linkKey,
  NETWORK_IDS,
  SOCIAL_NETWORKS,
  type SocialLink,
  type SocialNetwork,
} from '../model/social-links'
import { CustomLinkForm } from './CustomLinkForm'
import { SocialIcon } from './SocialIcon'

export function SiteSettingsPage() {
  const { t } = useTranslation()
  const { data, isLoading } = useSocialLinks()

  if (!data) {
    return (
      <div className="space-y-6">
        <SocialLinksHeader />
        {isLoading ? (
          <p className="text-sm text-muted-foreground">{t('common.loading')}</p>
        ) : (
          <p role="alert">{t('settings.socialLinks.loadError')}</p>
        )}
      </div>
    )
  }
  // Mounted once the stored links are here: the form starts from them, never from defaults.
  return <SocialLinksForm saved={data} />
}

function SocialLinksHeader({ actions }: Readonly<{ actions?: ReactNode }>) {
  const { t } = useTranslation()
  return (
    <PageHeader
      title={t('settings.socialLinks.title')}
      description={t('settings.socialLinks.subtitle')}
      actions={actions}
    />
  )
}

type Choice = { value: SocialNetwork | 'custom'; label: string }

function SocialLinksForm({ saved }: Readonly<{ saved: SocialLink[] }>) {
  const { t } = useTranslation()
  const update = useUpdateSocialLinks()
  const formId = useId()
  const addId = `${formId}-add`
  const [links, setLinks] = useState(saved)
  const [checked, setChecked] = useState(false)
  // The link of the person's own being written: a new one, or one from the list.
  const [writing, setWriting] = useState<CustomLink | 'new' | null>(null)
  // Where focus goes once the search or the dialog closes.
  const focusNext = useRef(addId)

  const fieldId = (link: SocialLink) => `${formId}-${linkKey(link)}`
  const change = (key: string, part: Partial<Pick<SocialLink, 'href' | 'enabled'>>) =>
    setLinks((current) =>
      current.map((link) => (linkKey(link) === key ? { ...link, ...part } : link)),
    )

  const shown = links.filter((link) => link.enabled)
  const inFooter = shown.filter((link) => isWebUrl(completeUrl(link.href)))
  const isDirty = JSON.stringify(links) !== JSON.stringify(saved)

  const choices: Choice[] = [
    ...NETWORK_IDS.filter((id) => !shown.some((link) => link.platform === id)).map((id) => ({
      value: id,
      label: SOCIAL_NETWORKS[id],
    })),
    { value: 'custom', label: t('settings.socialLinks.other') },
  ]

  const add = ({ value: platform, label }: Choice) => {
    if (platform === 'custom') {
      // The dialog takes the focus itself.
      focusNext.current = ''
      setWriting('new')
      return
    }
    const link: SocialLink = links.find((entry) => entry.platform === platform) ?? {
      platform,
      label,
      href: '',
      enabled: true,
    }
    focusNext.current = fieldId(link)
    setChecked(false)
    // Last in the list, which is also its place in the footer.
    setLinks([...links.filter((entry) => entry !== link), { ...link, enabled: true }])
  }

  const remove = (link: SocialLink) => {
    if (link.platform === 'custom') setLinks(links.filter((entry) => entry !== link))
    else {
      // A good address is kept, so adding the network again brings it back.
      const href = completeUrl(link.href)
      change(link.platform, { enabled: false, href: isWebUrl(href) ? href : '' })
    }
    document.getElementById(addId)?.focus()
  }

  const save = () => {
    const completed = links.map((link) => ({ ...link, href: completeUrl(link.href) }))
    setLinks(completed)
    setChecked(true)
    const wrong = completed.find((link) => link.enabled && !isWebUrl(link.href))
    if (wrong) document.getElementById(fieldId(wrong))?.focus()
    else update.mutate(completed)
  }

  return (
    <>
      <form
        noValidate
        className="@container space-y-6"
        onSubmit={(event) => {
          event.preventDefault()
          save()
        }}
      >
        <SocialLinksHeader
          actions={
            <Button type="submit" disabled={!isDirty || update.isPending}>
              {t(update.isPending ? 'settings.actions.saving' : 'settings.actions.save')}
            </Button>
          }
        />

        <div className="grid items-start gap-4 @3xl:grid-cols-[3fr_2fr]">
          <Card className="divide-y px-4">
            {shown.length === 0 && (
              <p className="py-4 text-sm text-muted-foreground">
                {t('settings.socialLinks.empty')}
              </p>
            )}
            {shown.map((link) => {
              const key = linkKey(link)
              const id = fieldId(link)
              const wrong = checked && !isWebUrl(link.href)
              return (
                <div key={key} className="space-y-1 py-3">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <Label htmlFor={id} className="flex w-32 items-center gap-3">
                      <SocialIcon of={link} className="size-5 shrink-0" />
                      <span className="min-w-0 wrap-anywhere">{link.label}</span>
                    </Label>
                    <div className="flex min-w-56 flex-1 items-center gap-1">
                      <Input
                        id={id}
                        type="url"
                        value={link.href}
                        maxLength={500}
                        placeholder="https://"
                        aria-invalid={wrong}
                        aria-describedby={wrong ? `${id}-error` : undefined}
                        onChange={(event) => change(key, { href: event.target.value })}
                        onBlur={() => change(key, { href: completeUrl(link.href) })}
                      />
                      {link.platform === 'custom' && (
                        <Button
                          id={`${id}-edit`}
                          size="icon-sm"
                          variant="ghost"
                          aria-label={t('settings.socialLinks.edit', { name: link.label })}
                          onClick={() => {
                            focusNext.current = `${id}-edit`
                            setWriting(link)
                          }}
                        >
                          <IconPencil aria-hidden />
                        </Button>
                      )}
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={t('settings.socialLinks.remove', { name: link.label })}
                        onClick={() => remove(link)}
                      >
                        <IconTrash aria-hidden />
                      </Button>
                    </div>
                  </div>
                  {wrong && (
                    <p id={`${id}-error`} className="text-sm text-destructive">
                      {t('settings.socialLinks.invalid')}
                    </p>
                  )}
                </div>
              )
            })}
            <div className="py-4">
              <Combobox
                items={choices}
                onOpenChange={(open) => {
                  if (open) focusNext.current = addId
                }}
                value={null}
                onValueChange={(choice: Choice | null) => choice && add(choice)}
                // The way out stays in sight whatever is searched for.
                filter={(choice: Choice, query) =>
                  choice.value === 'custom' ||
                  choice.label.toLowerCase().includes(query.trim().toLowerCase())
                }
                autoHighlight
              >
                <ComboboxTrigger
                  id={addId}
                  // It is announced as a combobox, which does not take its name from its text.
                  aria-label={t('settings.socialLinks.add')}
                  render={<Button size="sm" variant="outline" />}
                >
                  <IconPlus aria-hidden /> {t('settings.socialLinks.add')}
                </ComboboxTrigger>
                <ComboboxContent
                  className="w-64"
                  finalFocus={() => document.getElementById(focusNext.current) ?? false}
                >
                  <ComboboxInput
                    showTrigger={false}
                    className="w-auto"
                    placeholder={t('settings.socialLinks.search')}
                    aria-label={t('settings.socialLinks.search')}
                  />
                  <ComboboxList>
                    {(choice: Choice) => (
                      <ComboboxItem
                        key={choice.value}
                        value={choice}
                        className={cn(
                          choice.value === 'custom' &&
                            'sticky -bottom-1 rounded-none border-t bg-popover py-2.5',
                        )}
                      >
                        <SocialIcon of={choice.value === 'custom' ? 'link' : choice.value} />
                        {choice.label}
                      </ComboboxItem>
                    )}
                  </ComboboxList>
                </ComboboxContent>
              </Combobox>
            </div>
          </Card>

          <section className="space-y-4 rounded-xl border bg-muted/40 p-4">
            <h3 className="text-sm text-muted-foreground">{t('settings.socialLinks.preview')}</h3>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <span className="flex items-center gap-2 text-foreground">
                <AppLogo className="size-6" />
                <span className="font-bold tracking-tight text-primary">
                  {t('home.footer.brand')}
                </span>
              </span>
              {inFooter.length > 0 ? (
                <ul className="flex flex-wrap gap-4 text-muted-foreground">
                  {inFooter.map((link) => (
                    <li key={linkKey(link)} title={link.label}>
                      <SocialIcon of={link} className="size-5" />
                      <span className="sr-only">{link.label}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-sm text-muted-foreground">
                  {t('settings.socialLinks.previewEmpty')}
                </span>
              )}
            </div>
          </section>
        </div>
      </form>

      {/* Outside the form: React passes a submit in the dialog up to whatever holds it. */}
      <Dialog open={writing !== null} onOpenChange={(open) => !open && setWriting(null)}>
        <DialogContent finalFocus={() => document.getElementById(focusNext.current || addId)}>
          <CustomLinkForm
            link={writing === 'new' || !writing ? undefined : writing}
            onDone={(link) => {
              setLinks((current) =>
                current.some((entry) => linkKey(entry) === link.id)
                  ? current.map((entry) => (linkKey(entry) === link.id ? link : entry))
                  : [...current, link],
              )
              setWriting(null)
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  )
}
