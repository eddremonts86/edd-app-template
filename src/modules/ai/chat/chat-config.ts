import type { ChatConfig, UiConfig } from '@edd_remonts/ai-schadcn-chat'

/**
 * One config for both AI surfaces — the global search and the help page.
 *
 * `baseUrl` is this app, not MiniMax. `@edd_remonts/ai-schadcn-chat` calls the
 * provider from the browser, so pointing it at MiniMax directly would ship the
 * API key to every visitor. `/api/ai/chat/completions` speaks the same OpenAI
 * protocol, keeps the key on the server, picks the provider from the server
 * config, and still applies the system prompt, reference context and audit log.
 */
const PROXY: ChatConfig['provider'] = {
  kind: 'openai-compatible',
  baseUrl: '/api/ai',
  chatPath: '/chat/completions',
  // The route authorises by session cookie; there is no client-side key to send.
  credentials: { apiKey: '' },
}

interface SurfaceOptions {
  /** Distinct per surface so the two panels don't share a transcript. */
  persistKey: string
  ui?: Partial<UiConfig>
}

/** The app's own welcome. Every other chat text comes from the library, in AiChatSurface. */
export function welcomeTexts(t: (key: string) => string): Partial<UiConfig> {
  return {
    greeting: t('ai.chat.welcome'),
    suggestions: ['explain', 'code', 'ideas', 'summarize'].map((key) =>
      t(`ai.chat.suggestions.${key}`),
    ),
  }
}

export function createChatConfig({ persistKey, ui }: SurfaceOptions): ChatConfig {
  return {
    provider: PROXY,
    // The server resolves the real model from its own config; an empty id here
    // would be sent verbatim, so name the surface instead of a provider model.
    model: { id: 'auto', label: 'Assistant', tools: false, vision: false },
    // Empty on purpose: the route builds a system prompt from the request
    // locale, so one from the client would both duplicate it and pin the
    // assistant to whatever language this bundle was built with. The library
    // only emits a system message when this is non-empty.
    systemPrompt: '',
    temperature: 0.7,
    persistKey,
    retry: { attempts: 2, initialDelayMs: 800, maxDelayMs: 6_000 },
    ui: {
      // The server owns provider and model choice, so the pickers would only
      // offer options it ignores.
      showModelSelector: false,
      showDocumentPicker: false,
      showTokenCount: false,
      enableFileUpload: false,
      enableVoiceInput: false,
      theme: 'system',
      // The app has its own theme switch; the chat's would bypass it.
      showThemeToggle: false,
      // A reply can name any address, and loading it would tell that site what the address says.
      enableRemoteImages: false,
      ...ui,
    },
  }
}
