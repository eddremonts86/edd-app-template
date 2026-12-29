import { useQueryClient } from '@tanstack/react-query'
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Inbox as InboxIcon,
  Loader2,
  Mail,
  MailOpen,
  Reply,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { buttonVariants } from '@/components/ui/button-variants'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useCurrentUser } from '@/modules/users'
import { useRouteSearch } from '@/shared/hooks/use-route-search'
import { intlLocale } from '@/shared/lib/i18n/locales'
import {
  SEARCH_MODES,
  type SearchMode,
  formatCount,
  isSearchTimeout,
} from '@/shared/lib/table/query'
import { toast } from '@/shared/lib/toast'
import { cn } from '@/shared/lib/utils'
import {
  type TableData,
  TableEmptyState,
  TableErrorState,
  TableSkeleton,
  useTableTotal,
} from '@/shared/ui/tables'
import {
  type ContactMessageRow,
  contactMessagesSource,
  saveMessageStatus,
} from '../api/contact-messages.table'
import { INBOX_FILTERS } from '../model/table-search'
import { folderOf, type MessageStatus } from '../model/types'
import { shortWhen } from '../model/when'

const PROJECT_TYPES = [
  { value: 'saas', label: 'SaaS' },
  { value: 'landing', label: 'Landing' },
  { value: 'webapp', label: 'Webapp' },
]
const projectLabel = (value: string) =>
  PROJECT_TYPES.find((type) => type.value === value)?.label ?? value

/** Each entry of the folder column is a pair of filters in the URL. */
const FOLDERS = [
  { id: 'inbox', icon: InboxIcon, folder: undefined, status: undefined },
  { id: 'unread', icon: Mail, folder: undefined, status: 'new' },
  { id: 'read', icon: MailOpen, folder: undefined, status: 'read' },
  { id: 'archived', icon: Archive, folder: 'archived', status: undefined },
] as const

const SORTS = [
  { id: 'newest', sort: undefined, dir: undefined },
  { id: 'oldest', sort: 'createdAt', dir: 'asc' },
  { id: 'sender', sort: 'email', dir: 'asc' },
] as const

/** How close to its end (px) the list asks for more. */
const LOAD_AHEAD = 400

/** Folders, messages and the one being read. In a narrow space, one at a time. */
export function Inbox({ data }: { data: TableData<ContactMessageRow> }) {
  const { t } = useTranslation()
  const { can } = useCurrentUser()
  const queryClient = useQueryClient()
  const [params, setParams] = useRouteSearch()
  const listRef = React.useRef<HTMLDivElement>(null)
  const readingRef = React.useRef<HTMLHeadingElement>(null)
  // A message read in "Unread" leaves the list at once, and stays open here.
  const [kept, setKept] = React.useState<ContactMessageRow | null>(null)

  const openId = params.message
  const open =
    data.rows.find((row) => row.id === openId) ?? (kept && kept.id === openId ? kept : null)
  const shownId = open?.id

  // With room for one pane, opening and closing hides whatever had the focus.
  const lastShown = React.useRef(shownId)
  React.useEffect(() => {
    const previous = lastShown.current
    lastShown.current = shownId
    if (previous === shownId) return
    if (!shownId) document.getElementById(`message-${previous}`)?.focus()
    else if (listRef.current && getComputedStyle(listRef.current).display === 'none') {
      readingRef.current?.focus()
    }
  }, [shownId])

  const setStatus = (message: ContactMessageRow, status: MessageStatus, success?: string) => {
    setKept({ ...message, status, folder: folderOf(status) })
    saveMessageStatus(queryClient, message.id, status)
      .then(() => success && toast.success(success))
      .catch((error: unknown) => {
        setKept((current) => (current?.id === message.id ? message : current))
        toast.error(t('contactMessages.messages.markError'), {
          description: error instanceof Error ? error.message : t('common.unknownError'),
        })
      })
  }

  const openMessage = (message: ContactMessageRow) => {
    setKept(message)
    // Going back returns to the list; moving between messages does not pile up in the history.
    setParams({ message: message.id }, { push: !open })
    if (message.status === 'new' && can('contact_messages.update')) setStatus(message, 'read')
  }
  const close = () => setParams({ message: undefined })

  return (
    <div className="@container flex min-h-0 flex-1 max-md:min-h-96">
      <div className="flex min-h-0 w-full overflow-hidden rounded-3xl border bg-card">
        <FolderColumn />
        <section
          ref={listRef}
          aria-label={t('contactMessages.list')}
          className={cn(
            'min-w-0 flex-1 flex-col @2xl:flex @2xl:w-80 @2xl:flex-none @2xl:border-r',
            open ? 'hidden' : 'flex',
          )}
        >
          <ListTools data={data} />
          <MessageList data={data} openId={shownId} onOpen={openMessage} />
        </section>
        <section
          aria-label={t('contactMessages.reading')}
          className={cn('min-w-0 flex-1 flex-col @2xl:flex', open ? 'flex' : 'hidden')}
        >
          {open ? (
            <Reading
              message={open}
              headingRef={readingRef}
              onClose={close}
              onStatus={
                can('contact_messages.update')
                  ? (status, success) => {
                      setStatus(open, status, success)
                      if (folderOf(status) !== open.folder) close()
                    }
                  : undefined
              }
            />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-sm text-muted-foreground">
              <MailOpen className="size-8" aria-hidden />
              {t('contactMessages.pickOne')}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

/** The folder and project type in the URL, and how to change them. */
function useFolders() {
  const [params, setParams] = useRouteSearch()
  const current =
    FOLDERS.find(
      ({ folder, status }) =>
        folder === (params.folder === 'archived' ? 'archived' : undefined) &&
        status === params.status,
    )?.id ?? 'inbox'
  return {
    current,
    pick: (id: string) => {
      const { folder, status } = FOLDERS.find((entry) => entry.id === id) ?? FOLDERS[0]
      setParams({ folder, status, message: undefined })
    },
    projectType: params.projectType,
    pickType: (projectType: string | undefined) => setParams({ projectType, message: undefined }),
  }
}

const folderButton =
  'flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring'
const folderTone = (active: boolean) =>
  active
    ? 'bg-accent font-medium text-accent-foreground'
    : 'hover:bg-accent hover:text-accent-foreground'

function FolderColumn() {
  const { t, i18n } = useTranslation()
  const { current, pick, projectType, pickType } = useFolders()
  const inbox = useTableTotal(contactMessagesSource, '', INBOX_FILTERS).data
  const counts: Partial<Record<string, number>> = {
    inbox: inbox?.totalCount,
    unread: inbox?.unreadCount,
  }

  return (
    <nav
      aria-label={t('contactMessages.folders.label')}
      className="hidden w-44 shrink-0 flex-col gap-1 overflow-y-auto border-r p-3 @4xl:flex"
    >
      {FOLDERS.map(({ id, icon: Icon }) => (
        <button
          key={id}
          type="button"
          aria-current={current === id ? 'true' : undefined}
          className={cn(folderButton, folderTone(current === id))}
          onClick={() => pick(id)}
        >
          <Icon className="size-4 shrink-0" aria-hidden />
          <span className="flex-1 truncate">{t(`contactMessages.folders.${id}`)}</span>
          {Boolean(counts[id]) && (
            <span className="text-xs tabular-nums">{formatCount(counts[id]!, i18n.language)}</span>
          )}
        </button>
      ))}
      <h2 className="px-3 pt-4 pb-1 text-xs text-muted-foreground">
        {t('contactMessages.table.projectType')}
      </h2>
      {PROJECT_TYPES.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          aria-pressed={projectType === value}
          className={cn(folderButton, folderTone(projectType === value))}
          onClick={() => pickType(projectType === value ? undefined : value)}
        >
          {label}
        </button>
      ))}
    </nav>
  )
}

function ListTools({ data }: { data: TableData<ContactMessageRow> }) {
  const { t } = useTranslation()
  const [params, setParams] = useRouteSearch()
  const { current, pick, projectType, pickType } = useFolders()
  const sort =
    SORTS.find((entry) => entry.sort === params.sort && entry.dir === params.dir)?.id ?? ''
  const folders = FOLDERS.map(({ id }) => ({
    value: id as string,
    label: t(`contactMessages.folders.${id}`),
  }))
  const types = [{ value: 'all', label: t('contactMessages.allTypes') }, ...PROJECT_TYPES]
  const SearchIcon = data.isSearching ? Loader2 : Search

  return (
    <div className="flex shrink-0 flex-col gap-2 border-b p-3">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <SearchIcon
            aria-hidden
            className={cn(
              'absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground',
              data.isSearching && 'animate-spin',
            )}
          />
          <Input
            type="search"
            aria-label={t('contactMessages.search')}
            placeholder={t('contactMessages.search')}
            value={data.search}
            onChange={(event) => data.setSearch(event.target.value)}
            className="pl-9"
          />
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button variant="outline" size="icon" aria-label={t('contactMessages.listOptions')} />
            }
          >
            <SlidersHorizontal className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuGroup>
              <DropdownMenuLabel>{t('contactMessages.sort.label')}</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={sort}
                onValueChange={(id: string) => {
                  const picked = SORTS.find((entry) => entry.id === id)
                  setParams({ sort: picked?.sort, dir: picked?.dir })
                }}
              >
                {SORTS.map(({ id }) => (
                  <DropdownMenuRadioItem key={id} value={id}>
                    {t(`contactMessages.sort.${id}`)}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel>{t('dataTable.search.mode')}</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={data.searchMode}
                onValueChange={(mode: SearchMode) => data.setSearchMode(mode)}
              >
                {SEARCH_MODES.map((mode) => (
                  <DropdownMenuRadioItem key={mode} value={mode}>
                    <span className="flex flex-col">
                      {t(`dataTable.search.${mode}`)}
                      <span className="text-xs opacity-80">
                        {t(`dataTable.search.${mode}Hint`)}
                      </span>
                    </span>
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {/* The folder column, where there is no room for it. */}
      <div className="flex gap-2 @4xl:hidden">
        <Select items={folders} value={current} onValueChange={(id) => id && pick(id)}>
          <SelectTrigger aria-label={t('contactMessages.folders.label')} className="min-w-0 flex-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {folders.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          items={types}
          value={projectType ?? 'all'}
          onValueChange={(value) => pickType(!value || value === 'all' ? undefined : value)}
        >
          <SelectTrigger
            aria-label={t('contactMessages.table.projectType')}
            className="min-w-0 flex-1"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {types.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {data.isSlowSearch && (
        <p role="status" className="text-xs text-warning">
          {t('dataTable.search.slow')}
        </p>
      )}
    </div>
  )
}

function MessageList({
  data,
  openId,
  onOpen,
}: {
  data: TableData<ContactMessageRow>
  openId?: string
  onOpen: (message: ContactMessageRow) => void
}) {
  const { t, i18n } = useTranslation()
  const locale = intlLocale(i18n.language)
  const scrollRef = React.useRef<HTMLDivElement>(null)
  const errorKey = isSearchTimeout(data.error) ? 'dataTable.search.timeout' : undefined

  React.useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }, [data.queryId])

  if (data.error && !data.rows.length) {
    return <TableErrorState onRetry={data.retry} descriptionKey={errorKey} />
  }
  if (data.isLoading) {
    return (
      <div className="p-3">
        <TableSkeleton rows={5} />
      </div>
    )
  }
  if (!data.rows.length) {
    return (
      <div className="flex min-h-48 flex-1 p-4">
        <TableEmptyState
          isSearchActive={Boolean(data.search)}
          onClearSearch={() => data.setSearch('')}
          noDataKey="contactMessages.empty.folder"
        />
      </div>
    )
  }

  return (
    <div
      ref={scrollRef}
      className="min-h-0 flex-1 overflow-y-auto"
      onScroll={({ currentTarget: box }) => {
        const left = box.scrollHeight - box.scrollTop - box.clientHeight
        if (left < LOAD_AHEAD && data.hasNextPage && !data.isFetchingNextPage) data.fetchNextPage()
      }}
    >
      <ul className="divide-y">
        {data.rows.map((message) => {
          const unread = message.status === 'new'
          return (
            // The browser skips drawing the rows out of sight, however many are loaded.
            <li
              key={message.id}
              className="[contain-intrinsic-size:auto_6rem] [content-visibility:auto]"
            >
              <button
                id={`message-${message.id}`}
                type="button"
                aria-current={message.id === openId ? 'true' : undefined}
                onClick={() => onOpen(message)}
                className={cn(
                  'relative flex w-full flex-col items-start gap-1 px-5 py-3 text-left text-sm outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                  message.id === openId && 'bg-muted hover:bg-muted',
                )}
              >
                {unread && (
                  <span className="absolute top-4.5 left-2 size-2 rounded-full bg-primary">
                    <span className="sr-only">{t('contactMessages.folders.unread')}</span>
                  </span>
                )}
                <span className="flex w-full items-baseline gap-2">
                  <span className={cn('min-w-0 flex-1 truncate', unread && 'font-semibold')}>
                    {message.email}
                  </span>
                  <time
                    dateTime={message.createdAt}
                    className="shrink-0 text-xs text-muted-foreground"
                  >
                    {shortWhen(message.createdAt, locale)}
                  </time>
                </span>
                <span className="w-full truncate text-muted-foreground">
                  {message.message || t('contactMessages.table.emptyMessage')}
                </span>
                <Badge variant="outline">{projectLabel(message.projectType)}</Badge>
              </button>
            </li>
          )
        })}
      </ul>
      {data.hasNextPage && (
        <div className="flex justify-center p-3">
          <Button
            variant="ghost"
            size="sm"
            disabled={data.isFetchingNextPage}
            onClick={data.fetchNextPage}
          >
            {t(data.isFetchingNextPage ? 'common.loadingMore' : 'common.loadMore')}
          </Button>
        </div>
      )}
      {data.isCapped && (
        <p className="p-3 text-center text-xs text-muted-foreground">
          {t('dataTable.capped', { count: data.rows.length })}
        </p>
      )}
      {Boolean(data.error) && (
        <div role="alert" className="flex flex-col items-center gap-2 p-3 text-sm text-destructive">
          {t(errorKey ?? 'common.error.description')}
          <Button variant="outline" size="sm" onClick={data.retry}>
            {t('common.retry')}
          </Button>
        </div>
      )}
    </div>
  )
}

function Reading({
  message,
  headingRef,
  onClose,
  onStatus,
}: {
  message: ContactMessageRow
  headingRef: React.Ref<HTMLHeadingElement>
  onClose: () => void
  /** Left out for people who may only read. */
  onStatus?: (status: MessageStatus, success: string) => void
}) {
  const { t, i18n } = useTranslation()
  const archived = message.folder === 'archived'
  const unread = message.status === 'new'
  const received = new Intl.DateTimeFormat(intlLocale(i18n.language), {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(message.createdAt))

  return (
    <>
      <div className="flex min-h-15.25 shrink-0 flex-wrap items-center gap-2 border-b p-3">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t('contactMessages.backToList')}
          className="@2xl:hidden"
          onClick={onClose}
        >
          <ArrowLeft className="size-4" />
        </Button>
        <a href={`mailto:${message.email}`} className={cn(buttonVariants({ size: 'sm' }), 'gap-2')}>
          <Reply className="size-4" aria-hidden />
          {t('contactMessages.actions.reply')}
        </a>
        {onStatus && (
          <>
            <Button
              variant="outline"
              size="sm"
              className="gap-2"
              onClick={() =>
                archived
                  ? onStatus('read', t('contactMessages.messages.unarchiveSuccess'))
                  : onStatus('archived', t('contactMessages.messages.archiveSuccess'))
              }
            >
              {archived ? (
                <ArchiveRestore className="size-4" aria-hidden />
              ) : (
                <Archive className="size-4" aria-hidden />
              )}
              {t(`contactMessages.actions.${archived ? 'unarchive' : 'archive'}`)}
            </Button>
            {!archived && (
              <Button
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={() =>
                  unread
                    ? onStatus('read', t('contactMessages.messages.markReadSuccess'))
                    : onStatus('new', t('contactMessages.messages.markNewSuccess'))
                }
              >
                {unread ? (
                  <MailOpen className="size-4" aria-hidden />
                ) : (
                  <Mail className="size-4" aria-hidden />
                )}
                {/* On a phone only the icon fits beside the others. */}
                <span className="sr-only @md:not-sr-only">
                  {t(`contactMessages.actions.${unread ? 'markRead' : 'markNew'}`)}
                </span>
              </Button>
            )}
          </>
        )}
      </div>
      <article className="min-h-0 flex-1 overflow-y-auto p-5 @2xl:p-7">
        <header className="flex flex-wrap items-center gap-3">
          <Avatar aria-hidden>
            <AvatarFallback>{message.email[0]?.toUpperCase()}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1 basis-52">
            <h2 ref={headingRef} tabIndex={-1} className="font-semibold break-all outline-none">
              {message.email}
            </h2>
            <time dateTime={message.createdAt} className="text-sm text-muted-foreground">
              {received}
            </time>
          </div>
          <Badge variant="outline">{projectLabel(message.projectType)}</Badge>
        </header>
        <p className="mt-6 max-w-prose leading-7 wrap-break-word whitespace-pre-wrap">
          {message.message || t('contactMessages.table.emptyMessage')}
        </p>
      </article>
    </>
  )
}
