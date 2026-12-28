import { z } from 'zod'

export const AI_PROVIDER_IDS = [
  'minimax',
  'llama-cpp',
  'ollama',
  'lm-studio',
  'openai',
  'anthropic',
] as const

export const aiProviderSchema = z.enum(AI_PROVIDER_IDS)
export type AiProviderId = z.infer<typeof aiProviderSchema>
export type AiProvider = AiProviderId

type Translate = (key: string, options?: Record<string, number>) => string

const isJsonObject = (value: string) => {
  try {
    const parsed: unknown = JSON.parse(value)
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
  } catch {
    return false
  }
}

/**
 * One provider's configuration, checked by the settings form and by the server that saves it.
 * The form passes `t`; without it an issue carries the translation key.
 */
export function createAiConfigSchema(t: Translate = (key) => key) {
  const required = z.string().trim().min(1, t('validation.required'))

  const decimal = (min: number, max: number) => {
    const message = t('validation.numberRange', { min, max })
    return z.number(message).min(min, message).max(max, message)
  }
  const whole = (min: number, max: number) => {
    const message = t('validation.wholeNumberRange', { min, max })
    return z.number(message).int(message).min(min, message).max(max, message)
  }
  const atLeastOne = t('validation.wholeNumberMin', { min: 1 })

  return z.object({
    provider: aiProviderSchema,
    baseUrl: z.url({ protocol: /^https?$/, error: t('validation.invalidUrl') }),
    port: whole(1, 65535),
    token: z.string().optional(),
    apiKey: z.string().optional(),
    parameters: z.object({
      model: required,
      temperature: decimal(0, 2),
      max_tokens: z.number(atLeastOne).int(atLeastOne).min(1, atLeastOne),
      top_p: decimal(0, 1),
      frequency_penalty: decimal(-2, 2),
      presence_penalty: decimal(-2, 2),
    }),
    endpoints: z.object({
      chat: required,
      models: required,
      load: z.string().optional(),
      download: z.string().optional(),
      status: z.string().optional(),
    }),
    // Milliseconds; an hour at most, for large local models.
    timeout: whole(100, 3_600_000),
    additionalParams: z
      .string()
      .refine((value) => !value.trim() || isJsonObject(value), t('validation.invalidJson'))
      .optional(),
  })
}

export type AiConfigFormData = z.infer<ReturnType<typeof createAiConfigSchema>>
export type AiParameters = AiConfigFormData['parameters']

/** What the settings page saves. */
export const aiConfigStoreSchema = z.object({
  activeProvider: aiProviderSchema,
  providers: z.partialRecord(aiProviderSchema, createAiConfigSchema()),
})

export interface AiConfigStore {
  activeProvider: AiProvider
  providers: Record<AiProvider, AiConfigFormData>
}

export interface AiConfigAuditLog {
  id: string
  timestamp: string
  action: 'update' | 'reset'
  changes?: Partial<AiConfigFormData>
  userId?: string
}

export type AiGenerationParams = {
  temperature: number
  maxTokens: number
  topP: number
}

export type AiProviderRuntimeConfig = {
  id: AiProviderId
  baseUrl: string
  endpoints: {
    chat: string
    models: string
  }
  headers: Record<string, string>
  defaultModel: string
  generation: AiGenerationParams
}

export type AiRuntimeConfig = {
  baseUrl: string
  providerPriority: AiProviderId[]
  requestTimeoutMs: number
  providers: Record<AiProviderId, AiProviderRuntimeConfig>
}
