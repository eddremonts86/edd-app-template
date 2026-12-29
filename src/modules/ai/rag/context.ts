import { chatMay, chatSources } from '@/modules/ai/server/chat-sources'
import { detectIntent, tokenize, type Intent } from './intents'

// ---------------------------------------------------------------------------
// Intent Detection
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Action Detection (CRUD operations)
// ---------------------------------------------------------------------------

type ActionType = 'create' | 'edit' | 'delete'
type ActionEntity = 'user'

interface ActionIntent {
  action: ActionType
  entity: ActionEntity
}

const ACTION_KEYWORDS: Record<ActionType, string[]> = {
  create: [
    'crea',
    'crear',
    'create',
    'add',
    'añadir',
    'añade',
    'agregar',
    'agrega',
    'nueva',
    'nuevo',
    'new',
    'registra',
    'registrar',
    'genera',
    'generar',
    'haz',
    'hazme',
    'pon',
    'ponme',
    'make',
  ],
  edit: [
    'edita',
    'editar',
    'edit',
    'update',
    'actualiza',
    'actualizar',
    'modifica',
    'modificar',
    'cambia',
    'cambiar',
    'change',
    'modify',
  ],
  delete: [
    'elimina',
    'eliminar',
    'delete',
    'remove',
    'borra',
    'borrar',
    'quita',
    'quitar',
    'remueve',
    'remover',
  ],
}

// Users are the only entity this app creates, edits or deletes from chat.
const ENTITY_KEYWORDS: Record<ActionEntity, string[]> = {
  user: ['usuario', 'usuarios', 'user', 'users', 'miembro', 'member', 'cuenta', 'account'],
}

function detectActionIntent(query: string): ActionIntent | null {
  const haystack = tokenize(query)

  let detectedAction: ActionType | null = null
  let detectedEntity: ActionEntity | null = null

  for (const [action, keywords] of Object.entries(ACTION_KEYWORDS)) {
    if (keywords.some((kw) => haystack.includes(tokenize(kw)))) {
      detectedAction = action as ActionType
      break
    }
  }

  if (!detectedAction) return null

  for (const [entity, keywords] of Object.entries(ENTITY_KEYWORDS)) {
    if (keywords.some((kw) => haystack.includes(tokenize(kw)))) {
      detectedEntity = entity as ActionEntity
      break
    }
  }

  if (!detectedEntity) return null

  return { action: detectedAction, entity: detectedEntity }
}

// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Application Knowledge Base (always injected as base context)
// ---------------------------------------------------------------------------

interface AppKnowledge {
  navigation: {
    main: Array<{
      label: string
      labelEs: string
      url: string
      description?: string
      descriptionEs?: string
    }>
    // Same shape as `main`: every secondary entry is a real route now that
    // none of them are bare actions.
    secondary: Array<{
      label: string
      labelEs: string
      url: string
      description?: string
      descriptionEs?: string
    }>
  }
  pages: Record<
    string,
    {
      title: string
      titleEs: string
      features: string[]
      actions?: string[]
    }
  >
  commonQuestions: {
    whereToFind: Record<string, string>
    howTo: Record<string, string>
  }
}

let cachedKnowledge: AppKnowledge | null = null

async function resolveKnowledgePath() {
  const { resolveAiDataFilePath } = await import('@/modules/ai/server/data-paths')
  return resolveAiDataFilePath('app-knowledge.json')
}

async function loadAppKnowledge(): Promise<AppKnowledge | null> {
  if (cachedKnowledge) return cachedKnowledge

  try {
    const fsModule = 'node:fs/promises'
    const { default: fs } = await import(/* @vite-ignore */ fsModule)

    const knowledgePath = await resolveKnowledgePath()
    const content = await fs.readFile(knowledgePath, 'utf-8')
    const data = JSON.parse(content)
    cachedKnowledge = data as AppKnowledge
    return cachedKnowledge
  } catch {
    return null
  }
}

function buildAppNavigationContext(knowledge: AppKnowledge, locale: string): string {
  const isSpanish = locale.startsWith('es')
  const lines = ['[Application Navigation — Available Pages]']

  for (const item of knowledge.navigation.main) {
    const label = isSpanish ? item.labelEs : item.label
    const desc = isSpanish ? (item.descriptionEs ?? item.description) : item.description
    const suffix = desc ? ` — ${desc}` : ''
    lines.push(`• ${label}: ${item.url}${suffix}`)
  }

  for (const item of knowledge.navigation.secondary) {
    const label = isSpanish ? item.labelEs : item.label
    const description = isSpanish ? item.descriptionEs : item.description
    lines.push(`• ${label}: ${item.url}${description ? ` — ${description}` : ''}`)
  }

  return lines.join('\n')
}

function buildPageContext(knowledge: AppKnowledge, pageUrl: string, locale: string): string {
  const page = knowledge.pages[pageUrl]
  if (!page) return ''

  const isSpanish = locale.startsWith('es')
  const title = isSpanish ? page.titleEs : page.title
  const lines = [`[Page: ${title} (${pageUrl})]`]
  lines.push(`Features: ${page.features.join('; ')}`)
  if (page.actions) {
    lines.push(`Available actions: ${page.actions.join(', ')}`)
  }
  return lines.join('\n')
}

function buildCommonAnswersContext(knowledge: AppKnowledge, intents: Intent[]): string {
  const lines: string[] = []

  // Map intents to whereToFind keys
  const intentToKey: Partial<Record<Intent, string>> = {
    users: 'users',
    contactMessages: 'contactMessages',
    settings: 'settings',
    ai: 'ai',
    database: 'database',
    help: 'help',
  }

  for (const intent of intents) {
    const key = intentToKey[intent]
    if (key && knowledge.commonQuestions.whereToFind[key]) {
      lines.push(knowledge.commonQuestions.whereToFind[key])
    }
  }

  return lines.length > 0 ? `[Quick Answers]\n${lines.join('\n')}` : ''
}

// ---------------------------------------------------------------------------
// Dynamic Context (data from DB)
// ---------------------------------------------------------------------------

async function fetchDynamicContext(intents: Intent[], used: string[] = []): Promise<string | null> {
  const sections: string[] = []

  try {
    // The prompt is an answer to the caller: data they may not read never enters it.
    for (const source of chatSources) {
      if (!intents.includes(source.intent)) continue
      if (!(await chatMay(source.permission))) {
        sections.push(`[${source.title}]\nThe current user does not have permission to see this.`)
        continue
      }
      sections.push(`[${source.title}]\n${await source.read()}`)
      used.push(source.permission)
    }

    if (intents.includes('dashboard')) {
      // Add app-specific dashboard data here
    }

    // Dashboard stats skipped for now as they require complex aggregation
    // If needed, we can add simple counts here

    if (intents.includes('status')) {
      sections.push(
        [
          `[System Status]`,
          `Time: ${new Date().toISOString()}`,
          `Environment: ${process.env.NODE_ENV}`,
        ].join('\n'),
      )
    }

    return sections.length > 0 ? sections.join('\n\n') : null
  } catch (error) {
    console.error('Error fetching dynamic context from DB:', error)
    return null
  }
}

// ---------------------------------------------------------------------------
// Action Instructions (injected when user wants to perform an action)
// ---------------------------------------------------------------------------

// No role and no password: the chat never changes either.
const ACTION_CREATE_SCHEMAS: Record<ActionEntity, string> = {
  user: `{"name":"<user name>","email":"<user email>"}`,
}

const ACTION_UPDATE_SCHEMAS: Record<ActionEntity, string> = {
  user: `{"name":"<new name>","email":"<new email>"}`,
}

const ENTITY_LABELS: Record<ActionEntity, { en: string; es: string }> = {
  user: { en: 'user', es: 'usuario' },
}

function buildActionInstructions(actionIntent: ActionIntent, locale: string): string {
  const isSpanish = locale.startsWith('es')
  const entityLabel = isSpanish
    ? ENTITY_LABELS[actionIntent.entity].es
    : ENTITY_LABELS[actionIntent.entity].en

  if (actionIntent.action === 'create') {
    const schema = ACTION_CREATE_SCHEMAS[actionIntent.entity]
    return [
      `[ACTION REQUIRED]`,
      `The user wants to CREATE a new ${entityLabel}.`,
      `Extract the details from their message and generate a response that:`,
      `1. Confirms what you understood from their request`,
      `2. Includes a fenced code block with language "action" containing a JSON object with the action details`,
      `3. The JSON must follow this EXACT format:`,
      '```action',
      `{"type":"create_${actionIntent.entity}","data":${schema}}`,
      '```',
      `4. Fill in the data fields based on what the user provided. Use sensible defaults for missing fields.`,
      `5. After the code block, tell the user to click the button to confirm the creation.`,
      `IMPORTANT: The code block language MUST be "action" (not json, not javascript). This triggers the UI button.`,
    ].join('\n')
  }

  if (actionIntent.action === 'edit') {
    const schema = ACTION_UPDATE_SCHEMAS[actionIntent.entity]
    return [
      `[ACTION REQUIRED]`,
      `The user wants to EDIT/UPDATE a ${entityLabel}.`,
      `You MUST find the item to update from the data context provided above.`,
      `Match the item by title, name, or ID mentioned in the user's message.`,
      `Generate a response that:`,
      `1. Confirms which ${entityLabel} you identified and what changes will be made`,
      `2. Includes a fenced code block with language "action" containing:`,
      '```action',
      `{"type":"update_${actionIntent.entity}","id":"<item id>","data":${schema}}`,
      '```',
      `3. ONLY include the fields that need to change in the data object. Omit unchanged fields.`,
      `4. The "id" field is REQUIRED — get it from the data context above.`,
      `5. After the code block, tell the user to click the button to confirm the update.`,
      `IMPORTANT: The code block language MUST be "action" (not json, not javascript). This triggers the UI button.`,
      `If you cannot identify which ${entityLabel} to update, ask the user to clarify.`,
    ].join('\n')
  }

  if (actionIntent.action === 'delete') {
    return [
      `[ACTION REQUIRED]`,
      `The user wants to DELETE a ${entityLabel}.`,
      `You MUST find the item to delete from the data context provided above.`,
      `Match the item by title, name, or ID mentioned in the user's message.`,
      `Generate a response that:`,
      `1. Confirms which ${entityLabel} will be deleted and shows its details`,
      `2. Includes a fenced code block with language "action" containing:`,
      '```action',
      `{"type":"delete_${actionIntent.entity}","id":"<item id>"}`,
      '```',
      `3. The "id" field is REQUIRED — get it from the data context above.`,
      `4. After the code block, warn the user this action cannot be undone and tell them to click confirm.`,
      `IMPORTANT: The code block language MUST be "action" (not json, not javascript). This triggers the UI button.`,
      `If you cannot identify which ${entityLabel} to delete, ask the user to clarify.`,
    ].join('\n')
  }

  return ''
}

// ---------------------------------------------------------------------------
// Main Export
// ---------------------------------------------------------------------------

const ACTION_PERMISSIONS: Record<ActionType, string> = {
  create: 'users.create',
  edit: 'users.update',
  delete: 'users.delete',
}

export async function injectDynamicContext(
  query: string,
  locale: string = 'en',
  used: string[] = [],
): Promise<string> {
  const intents = detectIntent(query)
  const actionIntent = detectActionIntent(query)
  const contextParts: string[] = []

  try {
    // 1. Always inject app navigation context so the AI knows about the app structure
    const knowledge = await loadAppKnowledge()
    if (knowledge) {
      contextParts.push(buildAppNavigationContext(knowledge, locale))

      // If asking about navigation or "where to find", add quick answers
      if (intents.includes('navigation') || intents.length > 0) {
        const quickAnswers = buildCommonAnswersContext(knowledge, intents)
        if (quickAnswers) contextParts.push(quickAnswers)
      }

      // Add specific page context for matched intents
      const intentToUrl: Partial<Record<Intent, string>> = {
        dashboard: '/dashboard',
        users: '/dashboard/settings/users',
        contactMessages: '/dashboard/contact-messages',
        settings: '/dashboard/settings/system',
        ai: '/dashboard/settings/ia_config',
        database: '/dashboard/settings/database',
        help: '/dashboard/help',
      }

      for (const intent of intents) {
        const url = intentToUrl[intent]
        if (url) {
          const pageCtx = buildPageContext(knowledge, url, locale)
          if (pageCtx) contextParts.push(pageCtx)
        }
      }
    }

    // 2. Inject dynamic data from DB for data-related intents
    if (intents.length > 0) {
      const dataCtx = await fetchDynamicContext(intents, used)
      if (dataCtx) contextParts.push(dataCtx)
    }

    // 3. Inject action instructions when user wants to perform a CRUD operation
    if (actionIntent) {
      const actionInstructions = (await chatMay(ACTION_PERMISSIONS[actionIntent.action]))
        ? buildActionInstructions(actionIntent, locale)
        : '[ACTION NOT ALLOWED]\nTell the user this cannot be done from the chat. Propose no action.'
      if (actionInstructions) contextParts.push(actionInstructions)
    }
  } catch (error) {
    console.error('Error injecting dynamic context:', error)
  }

  return contextParts.join('\n\n')
}

// Export for testing
export {
  buildActionInstructions,
  buildAppNavigationContext,
  detectActionIntent,
  detectIntent,
  fetchDynamicContext,
  loadAppKnowledge,
}
export type { ActionEntity, ActionIntent, ActionType, AppKnowledge, Intent }
