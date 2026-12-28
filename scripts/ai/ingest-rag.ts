/**
 * Indexes the app's documentation into ChromaDB for the AI chat.
 *
 * Usage: pnpm rag:ingest
 * Sources: RAG_SOURCES, a comma-separated list of files and folders.
 * Safe to run again: it replaces what it indexed before.
 */
import { getCollection } from '@/modules/ai/rag/chroma-client'
import { generateEmbedding } from '@/modules/ai/rag/embeddings'
import { DEFAULT_RAG_SOURCES, ingestDocs } from '@/modules/ai/rag/ingest'

async function main() {
  const sources = (process.env.RAG_SOURCES || DEFAULT_RAG_SOURCES)
    .split(',')
    .map((source) => source.trim())
    .filter(Boolean)

  const { files, chunks } = await ingestDocs({
    root: process.cwd(),
    sources,
    collection: await getCollection(),
    embed: (text) => generateEmbedding(text, { strict: true }),
  })
  console.log(`Indexed ${chunks} passages from ${files} files.`)
}

main().catch((error) => {
  console.error('Ingestion failed:', error instanceof Error ? error.message : error)
  process.exit(1)
})
