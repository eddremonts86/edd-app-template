import type { AiConfigStore } from '@/modules/ai/config'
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

export async function writePersistedAiConfig(config: AiConfigStore) {
  const [stored, current] = await Promise.all([readStoredAiConfig(), readAiConfig()])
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
