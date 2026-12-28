import { readdir, readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import type { Collection } from 'chromadb'

/** Used when RAG_SOURCES is not set: files, or folders to search for Markdown. */
export const DEFAULT_RAG_SOURCES = 'src/modules/ai/data/app-knowledge.json,README.md,src/modules'

const MAX_CHUNK_CHARS = 1500
const MARKDOWN = /\.mdx?$/i

/**
 * The documentation files behind `sources`, relative to `root`. A folder only
 * ever yields Markdown; a JSON file is read when it is named itself. Nothing
 * else is read, whatever is listed, so settings and secrets stay out.
 */
export async function collectDocs(root: string, sources: string[]): Promise<string[]> {
  const found = new Set<string>()

  for (const source of sources) {
    const full = path.resolve(root, source)
    const relative = path.relative(root, full)
    if (relative.startsWith('..') || path.isAbsolute(relative)) {
      throw new Error(`RAG source outside the project: ${source}`)
    }
    const info = await stat(full).catch(() => null)
    if (!info) {
      console.warn(`RAG source not found, skipped: ${source}`)
    } else if (info.isFile()) {
      if (MARKDOWN.test(full) || /\.json$/i.test(full)) found.add(relative)
      else console.warn(`RAG source is not Markdown or JSON, skipped: ${source}`)
    } else {
      for (const entry of await readdir(full, { recursive: true, withFileTypes: true })) {
        const file = path.relative(root, path.join(entry.parentPath, entry.name))
        if (entry.isFile() && MARKDOWN.test(file) && !file.includes('node_modules')) {
          found.add(file)
        }
      }
    }
  }

  return [...found].sort()
}

/** Cuts Markdown at headings, and long sections at blank lines, repeating the heading. */
export function chunkMarkdown(text: string, max = MAX_CHUNK_CHARS): string[] {
  const sections: Array<{ heading: string; body: string }> = [{ heading: '', body: '' }]
  let fenced = false
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith('```')) fenced = !fenced
    if (!fenced && /^#{1,3} /.test(line)) sections.push({ heading: line, body: '' })
    else sections[sections.length - 1].body += `${line}\n`
  }

  return sections.flatMap(({ heading, body }) => {
    const room = Math.max(max - heading.length - 1, 1)
    const pieces: string[] = []
    let piece = ''
    for (const paragraph of body.split(/\n{2,}/)) {
      // A paragraph longer than a chunk is cut where the chunk ends.
      for (let at = 0; at < paragraph.length; at += room) {
        const part = paragraph.slice(at, at + room).trim()
        if (!part) continue
        if (piece && piece.length + part.length + 2 > room) {
          pieces.push(piece)
          piece = ''
        }
        piece = piece ? `${piece}\n\n${part}` : part
      }
    }
    if (piece) pieces.push(piece)
    return pieces.map((content) => (heading ? `${heading}\n${content}` : content))
  })
}

/** One Markdown section per entry, so a question finds the page or answer it is about. */
function jsonToMarkdown(json: string): string {
  return Object.entries(JSON.parse(json) as Record<string, unknown>)
    .flatMap(([section, value]) =>
      Object.entries((value ?? {}) as Record<string, unknown>).map(
        ([key, entry]) => `## ${section}: ${key}\n${JSON.stringify(entry, null, 1)}`,
      ),
    )
    .join('\n\n')
}

/**
 * Replaces the documentation in the index with the current files. Running it
 * again gives the same entries, and entries from other sources are left alone.
 */
export async function ingestDocs({
  root,
  sources,
  collection,
  embed,
}: {
  root: string
  sources: string[]
  collection: Pick<Collection, 'delete' | 'upsert'>
  embed: (text: string) => Promise<number[]>
}) {
  const files = await collectDocs(root, sources)
  const chunks: Array<{ id: string; file: string; document: string }> = []
  for (const file of files) {
    const text = await readFile(path.join(root, file), 'utf8')
    const markdown = MARKDOWN.test(file) ? text : jsonToMarkdown(text)
    chunkMarkdown(markdown).forEach((document, index) => {
      chunks.push({ id: `docs:${file}#${index}`, file, document })
    })
  }
  if (chunks.length === 0) throw new Error(`No documentation found in: ${sources.join(', ')}`)

  // Everything is embedded before the index changes: a failure leaves it as it was.
  const embeddings: number[][] = []
  for (const chunk of chunks) embeddings.push(await embed(`${chunk.file}\n${chunk.document}`))

  await collection.delete({ where: { source: 'docs' } })
  // ponytail: one call; batch it if a project's documentation passes Chroma's batch limit (~5000).
  await collection.upsert({
    ids: chunks.map((chunk) => chunk.id),
    embeddings,
    documents: chunks.map((chunk) => chunk.document),
    metadatas: chunks.map((chunk) => ({ source: 'docs', type: chunk.file })),
  })

  return { files: files.length, chunks: chunks.length }
}
