// @vitest-environment node
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vite-plus/test'
import { chunkMarkdown, collectDocs, ingestDocs } from '@/modules/ai/rag/ingest'

let root = ''

beforeAll(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'rag-'))
  const files: Record<string, string> = {
    'README.md': '# App\n\nWhat the app does.',
    'docs/guide.mdx': '## Sign in\n\nUse the form.',
    'docs/node_modules/dep/README.md': '# Dependency',
    'docs/settings.json': '{"secret":{"key":"value"}}',
    'knowledge.json': '{"pages":{"help":{"title":"Help"}}}',
    '.env': 'TOKEN=secret',
  }
  for (const [name, text] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(root, name)), { recursive: true })
    await writeFile(path.join(root, name), text)
  }
})
afterAll(() => rm(root, { recursive: true, force: true }))

const index = () => ({ delete: vi.fn(), upsert: vi.fn() })
const embed = async () => [0.1, 0.2]
const sources = ['README.md', 'docs', 'knowledge.json']

describe('documentation ingestion', () => {
  it('reads Markdown, and only the JSON that is named', async () => {
    await expect(collectDocs(root, [...sources, '.env'])).resolves.toEqual([
      'README.md',
      'docs/guide.mdx',
      'knowledge.json',
    ])
    await expect(collectDocs(root, ['../'])).rejects.toThrow('outside the project')
  })

  it('replaces its own entries, with the same ids on every run', async () => {
    const first = index()
    const second = index()
    await ingestDocs({ root, sources, collection: first, embed })
    await ingestDocs({ root, sources, collection: second, embed })

    expect(first.delete).toHaveBeenCalledWith({ where: { source: 'docs' } })
    expect(first.delete.mock.invocationCallOrder[0]).toBeLessThan(
      first.upsert.mock.invocationCallOrder[0],
    )
    expect(second.upsert.mock.calls[0][0].ids).toEqual(first.upsert.mock.calls[0][0].ids)
    expect(first.upsert.mock.calls[0][0].documents.join('\n')).toContain('## pages: help')
    expect(first.upsert.mock.calls[0][0].documents.join('\n')).not.toContain('secret')
  })

  it('leaves the index alone when embedding fails', async () => {
    const collection = index()
    const failing = async () => {
      throw new Error('offline')
    }

    await expect(ingestDocs({ root, sources, collection, embed: failing })).rejects.toThrow(
      'offline',
    )
    expect(collection.delete).not.toHaveBeenCalled()
    expect(collection.upsert).not.toHaveBeenCalled()
  })

  it('keeps passages short, under their heading, and code blocks whole', () => {
    const long = `## Setup\n\n${'word '.repeat(100)}\n\n${'more '.repeat(100)}`
    const chunks = chunkMarkdown(long, 200)

    expect(chunks.length).toBeGreaterThan(1)
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(200)
      expect(chunk.startsWith('## Setup\n')).toBe(true)
    }
    expect(chunkMarkdown('## Run\n```bash\n# start it\npnpm dev\n```')).toHaveLength(1)
  })
})
