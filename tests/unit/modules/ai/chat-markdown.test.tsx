import { Markdown } from '@edd_remonts/ai-schadcn-chat'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vite-plus/test'
import { createChatConfig } from '@/modules/ai/chat/chat-config'

// Renders the installed package, so an upgrade that changes this fails here.
describe('chat message rendering', () => {
  it('keeps only allowed HTML and still renders Markdown', () => {
    const { container } = render(
      <Markdown>
        {
          'a<br>b <span style="color: red" class="big" data-probe>hello</span>\n\n**bold**\n\n| a |\n| - |\n| 1 |'
        }
      </Markdown>,
    )

    expect(container.querySelector('br')).not.toBeNull()
    expect(container.textContent).toContain('hello')
    expect(container.querySelector('[style], .big, [data-probe]')).toBeNull()
    expect(container.querySelector('strong')).not.toBeNull()
    expect(container.querySelector('table')).not.toBeNull()
  })

  it('shows an image from another site as a link, without loading it', () => {
    const { enableRemoteImages } = createChatConfig({ persistKey: 'test' }).ui ?? {}
    const { container } = render(
      <Markdown enableRemoteImages={enableRemoteImages}>
        {'![chart](https://example.com/p.png?d=1)'}
      </Markdown>,
    )

    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('a')?.getAttribute('href')).toBe('https://example.com/p.png?d=1')
  })
})
