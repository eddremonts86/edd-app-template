// @vitest-environment node
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vite-plus/test'

// server.prod.mjs starts a server on import, so the two declarations are read out of it.
const source = readFileSync(join(process.cwd(), 'server.prod.mjs'), 'utf-8')
const start = source.indexOf('const PRIVATE_ADDRESS')
const end = source.indexOf('async function handle(')
const clientAddress = new Function(`${source.slice(start, end)}; return clientAddress`)() as (
  req: unknown,
) => string

const from = (remoteAddress: string, forwarded?: string) =>
  clientAddress({
    socket: { remoteAddress },
    headers: forwarded ? { 'x-forwarded-for': forwarded } : {},
  })

describe('the address the limits count by', () => {
  it('ignores what a visitor from the internet claims', () => {
    expect(from('203.0.113.9', '198.51.100.1')).toBe('203.0.113.9')
    expect(from('::ffff:203.0.113.9', '10.0.0.1')).toBe('::ffff:203.0.113.9')
  })

  it.each(['127.0.0.1', '::1', '::ffff:172.18.0.2', '10.0.3.4', '192.168.1.5', 'fd12::3'])(
    'takes the entry a proxy on %s added, not the ones the caller wrote',
    (proxy) => {
      expect(from(proxy, '1.1.1.1, 198.51.100.7')).toBe('198.51.100.7')
    },
  )

  it('falls back to the connection', () => {
    expect(from('172.18.0.2')).toBe('172.18.0.2')
  })
})
