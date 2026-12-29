import {
  IconChevronDown,
  IconCopy,
  IconDotsVertical,
  IconEdit,
  IconTrash,
} from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/shared/lib/utils'
import { isReadable } from '../../model/contrast'
import { THEME_MODES, type ThemeMode, type ThemeVersion } from '../../model/theme'
import { ThemeThumbnail } from './ThemeThumbnail'

/** One theme as a picture of each mode, offering only the actions it is handed. */
export function ThemeCard({
  name,
  version,
  activeModes,
  busy,
  onUse,
  onEdit,
  onCopy,
  onDelete,
}: Readonly<{
  name: string
  version: ThemeVersion
  activeModes: ThemeMode[]
  busy: boolean
  onUse?: (modes: ThemeMode[]) => void
  onEdit?: () => void
  onCopy?: () => void
  onDelete?: () => void
}>) {
  const { t } = useTranslation()
  const modes = THEME_MODES.filter((mode) => version[mode])
  const isActive = activeModes.length > 0
  const unused = modes.filter((mode) => !activeModes.includes(mode))
  const choices = [
    ...(modes.length > 1 && unused.length > 0 ? [{ id: 'both', modes }] : []),
    ...unused.map((mode) => ({ id: mode, modes: [mode] })),
  ]
  const editButton = onEdit && unused.length === 0

  return (
    <Card className={cn('flex h-full flex-col gap-4 p-4', isActive && 'ring-2 ring-primary')}>
      <div className="grid grid-cols-2 gap-2">
        {THEME_MODES.map((mode) =>
          version[mode] ? (
            <ThemeThumbnail key={mode} mode={mode} values={version[mode]} />
          ) : (
            <p
              key={mode}
              className="flex aspect-video items-center justify-center rounded-lg border border-dashed p-2 text-center text-xs text-muted-foreground"
            >
              {t('settings.themes.withoutMode', { mode: t(`settings.themes.mode.${mode}`) })}
            </p>
          ),
        )}
      </div>

      <div className="mt-auto flex items-center gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="max-w-full truncate text-base font-semibold" title={name}>
            {name}
          </h3>
          {activeModes.length === THEME_MODES.length ? (
            <Badge>{t('settings.themes.inUse')}</Badge>
          ) : (
            activeModes.map((mode) => (
              <Badge key={mode}>
                {t('settings.themes.activeIn', { mode: t(`settings.themes.mode.${mode}`) })}
              </Badge>
            ))
          )}
        </div>

        {editButton && (
          <Button size="sm" variant="outline" onClick={onEdit}>
            <IconEdit aria-hidden /> {t('settings.themes.edit')}
          </Button>
        )}
        {onUse && choices.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger
              disabled={busy}
              aria-label={t('settings.themes.useNamed', { name })}
              render={<Button size="sm" variant="outline" />}
            >
              {t('settings.themes.use')} <IconChevronDown aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {choices.map((choice) => (
                <DropdownMenuItem
                  key={choice.id}
                  disabled={choice.modes.some((mode) => !isReadable({ [mode]: version[mode] }))}
                  onClick={() => onUse(choice.modes)}
                >
                  {t(`settings.themes.mode.${choice.id}`)}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {((onEdit && !editButton) || onCopy || onDelete) && (
          <DropdownMenu>
            <DropdownMenuTrigger
              disabled={busy}
              aria-label={t('settings.themes.more', { name })}
              render={<Button size="icon-sm" variant="ghost" />}
            >
              <IconDotsVertical aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {onEdit && !editButton && (
                <DropdownMenuItem onClick={onEdit}>
                  <IconEdit aria-hidden /> {t('settings.themes.edit')}
                </DropdownMenuItem>
              )}
              {onCopy && (
                <DropdownMenuItem onClick={onCopy}>
                  <IconCopy aria-hidden /> {t('settings.themes.copy')}
                </DropdownMenuItem>
              )}
              {onDelete && (
                <DropdownMenuItem variant="destructive" disabled={isActive} onClick={onDelete}>
                  <IconTrash aria-hidden /> {t('settings.themes.delete')}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </Card>
  )
}
