/** Which data a question is about. Pure, so the browser can tell what the server will read. */
export type Intent =
  | 'users'
  | 'contactMessages'
  | 'dashboard'
  | 'settings'
  | 'ai'
  | 'database'
  | 'help'
  | 'navigation'
  | 'status'

const INTENT_KEYWORDS: Record<Intent, string[]> = {
  users: [
    'user',
    'users',
    'usuario',
    'usuarios',
    'admin',
    'admins',
    'administrador',
    'rol',
    'roles',
    'role',
    'miembro',
    'miembros',
    'member',
    'members',
  ],
  contactMessages: [
    'contact',
    'contacts',
    'contacto',
    'mensaje',
    'mensajes',
    'message',
    'messages',
    'inbox',
    'bandeja',
    'unread',
    'sin leer',
    'no leidos',
    'no leídos',
    'archivar',
    'archive',
    'responder',
    'reply',
  ],
  dashboard: [
    'dashboard',
    'panel',
    'inicio',
    'home',
    'estadísticas',
    'estadisticas',
    'stats',
    'resumen',
    'overview',
    'actividad',
    'activity',
  ],
  ai: [
    'proveedor',
    'proveedores',
    'provider',
    'providers',
    'modelo',
    'modelos',
    'model',
    'models',
    'minimax',
    'ollama',
    'openai',
    'anthropic',
    'lm studio',
    'temperature',
    'temperatura',
    'token',
    'tokens',
  ],
  database: [
    'database',
    'base de datos',
    'bd',
    'migracion',
    'migración',
    'migraciones',
    'migration',
    'migrations',
    'sql',
    'postgres',
    'esquema',
    'schema',
  ],
  settings: [
    'settings',
    'configuración',
    'configuracion',
    'ajustes',
    'idioma',
    'language',
    'tema',
    'theme',
    'dark',
    'light',
    'oscuro',
    'claro',
  ],
  help: ['help', 'ayuda', 'asistente', 'assistant', 'chat', 'ia', 'ai'],
  navigation: [
    'donde',
    'dónde',
    'where',
    'cómo llego',
    'como llego',
    'how to find',
    'navigate',
    'navegar',
    'ir a',
    'go to',
    'página',
    'pagina',
    'page',
    'sección',
    'seccion',
    'section',
    'menú',
    'menu',
    'sidebar',
    'barra lateral',
    'ver lista',
    'ver la lista',
    'ver los',
    'ver las',
    'lista de',
    'encontrar',
    'find',
    'acceder',
    'access',
    'abrir',
    'open',
    'mostrar',
    'show',
    'url',
    'enlace',
    'link',
  ],
  status: ['status', 'estado', 'system', 'sistema', 'health', 'salud'],
}

/**
 * Lowercased, punctuation turned into spaces, and padded — so a keyword can be
 * matched on word boundaries with a plain `includes`.
 *
 * Matching bare substrings made "Copenhagen" contain "open" and pulled a
 * navigation intent out of a question about the weather. Multi-word keywords
 * ('barra lateral', 'ir a') and accented ones ('sección') still work, which a
 * \b regex would not manage.
 */
export function tokenize(text: string): string {
  return ` ${text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()} `
}

export function detectIntent(query: string): Intent[] {
  const intents: Intent[] = []
  const haystack = tokenize(query)

  for (const [intent, keywords] of Object.entries(INTENT_KEYWORDS)) {
    if (keywords.some((kw) => haystack.includes(tokenize(kw)))) {
      intents.push(intent as Intent)
    }
  }

  return intents
}
