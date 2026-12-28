import { buildDefaultConfig, normalizeConfig, normalizeStore } from '@/modules/ai/config'
import type {
  AiConfigAuditLog,
  AiConfigFormData,
  AiConfigStore,
  AiProvider,
} from '@/modules/ai/config'
import type { AiProviderStatus } from '@/modules/ai/providers/types'
import { apiClient } from '@/shared/lib/api'

const AI_CONFIG_STORE_ENDPOINT = '/api/ai/config-store'
const AUDIT_LOGS_ENDPOINT = '/api/ai/audit'

export interface AiProviderModelInfo {
  id: string
  label: string
  active: boolean
}

export interface AiProviderModelsResponse {
  provider: AiProvider
  models: AiProviderModelInfo[]
  activeModelId: string | null
  configuredModelId: string | null
  resolvedModelId: string | null
}

export const aiConfigApi = {
  getConfigStore: async (): Promise<AiConfigStore> => {
    const { data } = await apiClient.get<AiConfigStore>(AI_CONFIG_STORE_ENDPOINT)
    return normalizeStore(data)
  },

  getConfig: async (): Promise<AiConfigFormData | null> => {
    try {
      const store = await aiConfigApi.getConfigStore()
      return store.providers[store.activeProvider]
    } catch {
      return null
    }
  },

  updateConfig: async (config: AiConfigFormData): Promise<AiConfigFormData> => {
    const nextConfig = normalizeConfig(config, config.provider)
    const store = await aiConfigApi.getConfigStore()

    const nextStore: AiConfigStore = {
      ...store,
      activeProvider: nextConfig.provider,
      providers: {
        ...store.providers,
        [nextConfig.provider]: nextConfig,
      },
    }

    // In this order: a configuration the server refuses must not be logged as saved.
    await aiConfigApi.persistStore(nextStore)
    await aiConfigApi.addAuditLog('update', nextConfig)
    return nextConfig
  },

  setActiveProvider: async (provider: AiProvider): Promise<AiConfigFormData> => {
    const store = await aiConfigApi.getConfigStore()
    const nextStore: AiConfigStore = {
      ...store,
      activeProvider: provider,
      providers: {
        ...store.providers,
        [provider]: normalizeConfig(store.providers[provider], provider),
      },
    }

    await aiConfigApi.persistStore(nextStore)
    return nextStore.providers[provider]
  },

  resetConfig: async (): Promise<void> => {
    const store = await aiConfigApi.getConfigStore()
    const provider = store.activeProvider
    const nextConfig = buildDefaultConfig(provider)

    const nextStore: AiConfigStore = {
      ...store,
      providers: {
        ...store.providers,
        [provider]: nextConfig,
      },
    }

    await aiConfigApi.persistStore(nextStore)
    await aiConfigApi.addAuditLog('reset', { provider })
  },

  persistStore: async (store: AiConfigStore): Promise<void> => {
    try {
      await apiClient.put(AI_CONFIG_STORE_ENDPOINT, store)
    } catch (error: unknown) {
      const axiosError = error as { response?: { status: number } }
      if (axiosError.response?.status === 404) {
        await apiClient.post(AI_CONFIG_STORE_ENDPOINT, store)
        return
      }
      throw error
    }
  },

  /**
   * Unifies the connection to AI agents.
   * Calls a server-side endpoint to avoid CORS issues and reuse probe logic.
   */
  testConnection: async (config: AiConfigFormData): Promise<boolean> => {
    try {
      const { data } = await apiClient.post<{ success: boolean }>('/api/ai/test-connection', config)
      return data.success
    } catch {
      return false
    }
  },

  getProviderStatuses: async (): Promise<AiProviderStatus[]> => {
    try {
      const { data } = await apiClient.get<{ statuses: AiProviderStatus[] }>('/api/ai/status')
      return data.statuses
    } catch {
      return []
    }
  },

  getProviderModels: async (config: AiConfigFormData): Promise<AiProviderModelsResponse> => {
    const { data } = await apiClient.post<AiProviderModelsResponse>('/api/ai/models', config)
    return data
  },

  addAuditLog: async (
    action: AiConfigAuditLog['action'],
    changes?: Partial<AiConfigFormData>,
  ): Promise<void> => {
    const log: AiConfigAuditLog = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      action,
      changes,
    }
    await apiClient.post(AUDIT_LOGS_ENDPOINT, log)
  },
}
