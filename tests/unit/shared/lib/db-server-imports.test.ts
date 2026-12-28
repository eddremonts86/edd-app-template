// The production build aliases '@/shared/lib/db' to a stub that throws (vite.config.ts,
// shouldStubDbForClientBuild), and that alias reaches the server bundle too. Server code that
// imports the bare path builds fine and then fails at run time — e-mail and billing did, silently.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vite-plus/test'

const BARE = /from\s+['"]@\/shared\/lib\/db['"]/

function serverFiles(dir: string, inServer = false): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name)
    if (e.isDirectory()) return serverFiles(path, inServer || e.name === 'server')
    return /\.tsx?$/.test(e.name) && (inServer || /\.server\.tsx?$/.test(e.name)) ? [path] : []
  })
}

describe('server code imports the database through @/shared/lib/db/index', () => {
  it('has no bare @/shared/lib/db import in server files', () => {
    const offenders = serverFiles('src').filter((f) => BARE.test(readFileSync(f, 'utf8')))
    expect(offenders).toEqual([])
  })
})
