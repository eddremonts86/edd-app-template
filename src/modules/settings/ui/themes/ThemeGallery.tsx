import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import type { ThemeMode } from '../../model/theme'

/** The page inside the preview frames: the pieces a theme changes, side by side. */
export function ThemeGallery({ mode }: Readonly<{ mode: ThemeMode }>) {
  const { t } = useTranslation()

  // The frame shows one mode whatever the person looking has chosen for the app.
  useEffect(() => {
    const root = document.documentElement
    const force = () => {
      const other = mode === 'dark' ? 'light' : 'dark'
      if (root.classList.contains(mode) && !root.classList.contains(other)) return
      root.classList.remove(other)
      root.classList.add(mode)
    }
    force()
    const observer = new MutationObserver(force)
    observer.observe(root, { attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [mode])

  const sample = (key: string) => t(`settings.themes.sample.${key}`)

  return (
    <main className="min-h-screen space-y-4 bg-background p-4 text-foreground">
      <div className="flex flex-wrap gap-3">
        <nav className="w-32 shrink-0 space-y-1 rounded-lg border border-sidebar-border bg-sidebar p-2 text-sm text-sidebar-foreground">
          <div className="rounded-md bg-sidebar-primary px-2 py-1 text-sidebar-primary-foreground">
            {sample('dashboard')}
          </div>
          <div className="rounded-md bg-sidebar-accent px-2 py-1 text-sidebar-accent-foreground">
            {sample('users')}
          </div>
          <div className="px-2 py-1">{sample('settings')}</div>
        </nav>
        <Card className="min-w-56 flex-1">
          <CardHeader>
            <CardTitle>{sample('title')}</CardTitle>
            <CardDescription>{sample('muted')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm">
              {sample('body')} <span className="text-primary underline">{sample('link')}</span>
            </p>
            <Input aria-label={sample('field')} placeholder={sample('field')} />
            <div className="flex flex-wrap items-center gap-2">
              <Button>{sample('save')}</Button>
              <Button variant="secondary">{sample('secondary')}</Button>
              <Button variant="outline">{sample('outline')}</Button>
              <Button variant="destructive">{sample('delete')}</Button>
              <Badge>{sample('badge')}</Badge>
              <Switch defaultChecked aria-label={sample('field')} />
            </div>
          </CardContent>
        </Card>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-lg border bg-popover p-3 text-sm text-popover-foreground shadow-lg">
          {sample('popover')}
          <div className="mt-2 rounded-md bg-accent px-2 py-1 text-accent-foreground">
            {sample('selected')}
          </div>
          <div className="mt-1 rounded-md bg-muted px-2 py-1 text-muted-foreground">
            {sample('muted')}
          </div>
        </div>
        <div className="flex h-28 items-end gap-2 rounded-lg border bg-card p-3" aria-hidden>
          {[
            'h-full bg-chart-1',
            'h-3/4 bg-chart-2',
            'h-1/2 bg-chart-3',
            'h-2/3 bg-chart-4',
            'h-1/3 bg-chart-5',
          ].map((bar) => (
            <div key={bar} className={`flex-1 rounded-sm ${bar}`} />
          ))}
        </div>
      </div>
      <Button className="ring-3 ring-ring">{sample('focused')}</Button>
      <div className="flex flex-wrap gap-2 rounded-lg border bg-card p-3">
        {(['success', 'warning', 'info'] as const).map((status) => (
          <Badge key={status} variant={status}>
            {sample(status)}
          </Badge>
        ))}
      </div>
      <div className="grid grid-cols-4 gap-4 pt-2 font-mono text-xs" aria-hidden>
        {[
          'shadow-2xs',
          'shadow-xs',
          'shadow-sm',
          'shadow',
          'shadow-md',
          'shadow-lg',
          'shadow-xl',
          'shadow-2xl',
        ].map((name) => (
          <div key={name} className={`rounded-lg border bg-card p-3 text-card-foreground ${name}`}>
            {name}
          </div>
        ))}
      </div>
    </main>
  )
}
