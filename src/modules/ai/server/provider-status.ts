import type { AiConfigFormData } from '@/modules/ai/config'
import { getAllAiConfigs } from '@/modules/ai/config/store'
import { listProviderStatuses, probeProvider } from '@/modules/ai/providers'
import { restoreKeys } from './secrets'

export async function getProviderStatuses() {
  return listProviderStatuses()
}

export async function testProviderConnection(config: AiConfigFormData) {
  const saved = (await getAllAiConfigs()).providers[config.provider]
  const status = await probeProvider(restoreKeys(config, saved, saved?.baseUrl))
  const success =
    status.status === 'available' ||
    (status.status === 'auth_required' && !config.apiKey && !config.token)

  return {
    success,
    status,
  }
}
