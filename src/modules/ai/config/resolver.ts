import { buildDefaultConfig, normalizeConfig } from './defaults'
import type { AiConfigFormData, AiProviderId } from './schema'

const MINIMAX_HOSTS = ['api.minimax.io', 'api.minimaxi.chat', 'api.minimaxi.com']

/**
 * The MiniMax key from the environment only goes to MiniMax itself, or to the
 * address the environment names: a saved URL cannot redirect it elsewhere.
 * `base` holds what the environment provides.
 */
function withholdEnvKey(config: AiConfigFormData, base: AiConfigFormData): AiConfigFormData {
  if (!base.apiKey) return config
  try {
    const url = new URL(config.baseUrl)
    if (url.origin === new URL(base.baseUrl).origin) return config
    if (url.protocol === 'https:' && MINIMAX_HOSTS.includes(url.hostname)) return config
  } catch {
    // Not a URL: no key.
  }
  return {
    ...config,
    apiKey: config.apiKey === base.apiKey ? '' : config.apiKey,
    token: config.token === base.apiKey ? '' : config.token,
  }
}

/**
 * Resolve a provider configuration by layering user overrides on top of the
 * built-in defaults (which already honour environment variables).
 *
 * Historical note: this previously read from `ia-config/*.js` legacy bootstrap
 * files. Those have been removed; `defaults.ts` is now the single source of
 * truth for provider defaults.
 */
export const resolveAiConfig = (
  providerId: AiProviderId,
  userConfig?: Partial<AiConfigFormData>,
): AiConfigFormData => {
  const base = buildDefaultConfig(providerId)
  // A blank in the persisted store must not shadow a value the environment
  // provides. Spreading userConfig wholesale meant an empty `apiKey` in
  // ai-config-store.json silenced a key that was sitting in .env, and every
  // provider reported AUTH_REQUIRED.
  const dropBlanks = <T extends Record<string, unknown>>(source?: T) =>
    Object.fromEntries(
      Object.entries(source ?? {}).filter(([, value]) => value !== undefined && value !== ''),
    )

  const { parameters, endpoints, ...rest } = userConfig ?? {}
  const overrides = {
    ...dropBlanks(rest as Record<string, unknown>),
    // `parameters` and `endpoints` are nested, so a blank inside them needs the
    // same treatment: a stored `parameters.model: ""` was replacing the model
    // the environment supplies, which left the provider with no model at all and
    // sent it whatever the calling route happened to pass as a fallback.
    parameters: { ...base.parameters, ...dropBlanks(parameters as Record<string, unknown>) },
    endpoints: { ...base.endpoints, ...dropBlanks(endpoints as Record<string, unknown>) },
  }
  const config = normalizeConfig({ ...base, ...overrides } as AiConfigFormData, providerId)
  return providerId === 'minimax' ? withholdEnvKey(config, base) : config
}

export const validateHardwareCompatibility = async (_config: AiConfigFormData) => true
