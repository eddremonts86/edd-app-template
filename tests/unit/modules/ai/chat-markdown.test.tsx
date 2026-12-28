import { Markdown } from '@edd_remonts/ai-schadcn-chat'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vite-plus/test'

// Renders the installed package, so this also fails if patches/ stops applying.
describe('chat message rendering', () => {
  it('shows HTML as text and still renders Markdown', () => {
    const inline = '<span data-probe="inline">hello</span>'
    const block = '<div data-probe="block">world</div>'
    const { container } = render(
      <Markdown>{`Say ${inline}\n\n${block}\n\n**bold**\n\n| a |\n| - |\n| 1 |`}</Markdown>,
    )

    expect(container.querySelector('[data-probe]')).toBeNull()
    expect(container.textContent).toContain(inline)
    expect(container.textContent).toContain(block)
    expect(container.querySelector('strong')).not.toBeNull()
    expect(container.querySelector('table')).not.toBeNull()
  })
})
