import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vite-plus/test'
import manifest from '../../../public/manifest.json'

// A missing icon fails silently: the browser shows a blank tab and nobody notices.
describe('brand icons', () => {
  it('exist for every icon the manifest and the page head name', () => {
    const head = readFileSync('src/routes/__root.tsx', 'utf8')
    const linked = [...head.matchAll(/href: '\/([\w.-]+\.(?:svg|ico|png))'/g)].map((m) => m[1])
    const names = [...manifest.icons.map((icon) => icon.src), ...linked]

    expect(linked).toContain('favicon.svg')
    expect(names.filter((name) => !existsSync(`public/${name}`))).toEqual([])
  })
})
