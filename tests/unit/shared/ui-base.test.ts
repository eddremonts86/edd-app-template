import { describe, expect, it } from 'vite-plus/test'
import pkg from '../../../package.json'

// The UI is shadcn on Base UI. `shadcn add` of a Radix component, or one pasted
// from an old example, shows up here as a new dependency.
describe('UI primitives', () => {
  it('do not depend on Radix', () => {
    const names = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })
    expect(names).toContain('@base-ui/react')
    expect(names.filter((name) => /^(radix-ui|@radix-ui\/|vaul$)/.test(name))).toEqual([])
  })
})
