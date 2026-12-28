import type { AiConfigFormData, AiConfigStore } from '@/modules/ai/config'
import { readAiConfig, readStoredAiConfig, writeAiConfig } from '@/modules/ai/config/file-store'
import { restoreKeys } from './secrets'

export async function readPersistedAiConfig() {
  return readAiConfig()
}

export async function readPersistedAiConfigOrEmpty() {
  try {
    return await readPersistedAiConfig()
  } catch {
    return createEmptyAiConfigStore()
  }
}

/**
 * The configured connection with the caller's model settings. Whoever sets an address
 * receives every chat sent to it, so only a super admin sends one of their own.
 */
export async function withConfiguredConnection(
  config: AiConfigFormData,
): Promise<AiConfigFormData | null> {
  const configured = (await readAiConfig()).providers[config.provider]
  return configured ? { ...configured, parameters: config.parameters } : null
}

/** The saved providers with only their model settings replaced by what was sent. */
function withModelSettingsOnly(
  incoming: AiConfigStore,
  stored: Partial<AiConfigStore>,
  current: AiConfigStore,
): AiConfigStore {
  const providers = { ...stored.providers } as AiConfigStore['providers']
  // What the screen's "Model Parameters" card holds; everything else is the connection.
  for (const [id, { parameters, additionalParams }] of Object.entries(incoming.providers ?? {})) {
    const key = id as keyof AiConfigStore['providers']
    // A provider nobody saved yet keeps its defaults; keys from the environment stay there.
    const { apiKey: _apiKey, token: _token, ...defaults } = current.providers[key]
    providers[key] = { ...(providers[key] ?? defaults), parameters, additionalParams }
  }
  return { activeProvider: incoming.activeProvider, providers }
}

export async function writePersistedAiConfig(
  config: AiConfigStore,
  { connection }: { connection: boolean },
) {
  const [stored, current] = await Promise.all([readStoredAiConfig(), readAiConfig()])
  if (!connection) {
    const next = withModelSettingsOnly(config, stored, current)
    await writeAiConfig(next)
    return next
  }
  // The browser only holds the mask. Keep what was saved, never the key from the environment.
  const providers = Object.fromEntries(
    Object.entries(config.providers ?? {}).map(([id, provider]) => {
      const key = id as keyof AiConfigStore['providers']
      return [id, restoreKeys(provider, stored.providers?.[key], current.providers[key]?.baseUrl)]
    }),
  ) as AiConfigStore['providers']
  const next = { ...config, providers }
  await writeAiConfig(next)
  return next
}

export function createEmptyAiConfigStore() {
  return {
    activeProvider: 'llama-cpp',
    providers: {},
  }
}

export function createAiConfigReadErrorPayload(error: unknown) {
  const errorMessage = error instanceof Error ? error.message : String(error)
  const errorStack = error instanceof Error ? error.stack : ''

  return {
    activeProvider: 'lm-studio',
    providers: {},
    _debug_error: errorMessage,
    _debug_stack: errorStack,
  }
}
