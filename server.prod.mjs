/**
 * Production HTTP server wrapper for TanStack Start.
 *
 * TanStack Start (Vite plugin) builds:
 *   dist/server/server.js  — Web Fetch API handler (SSR)
 *   dist/client/           — static assets served at /
 *
 * Usage: node server.prod.mjs
 */
import { createReadStream, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const PORT = parseInt(process.env.PORT ?? '2999', 10)
const HOST = process.env.HOST ?? '0.0.0.0'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
const CLIENT_DIR = resolve(__dirname, 'dist/client')

// MIME types for static files
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain',
  '.webmanifest': 'application/manifest+json',
}

// Try to serve a static file; return true if served
function tryServeStatic(pathname, res) {
  // Prevent path traversal
  const safePath = pathname.replace(/\.\./g, '')
  const filePath = join(CLIENT_DIR, safePath)

  // Must stay within CLIENT_DIR
  if (!filePath.startsWith(CLIENT_DIR)) return false

  let stat
  try {
    stat = statSync(filePath)
  } catch {
    return false
  }

  if (!stat.isFile()) return false

  const ext = extname(filePath).toLowerCase()
  const mime = MIME[ext] ?? 'application/octet-stream'

  // Immutable cache for hashed assets (Vite uses hash in filename)
  const isHashedAsset = /\/assets\//.test(safePath)
  const cacheControl = isHashedAsset
    ? 'public, max-age=31536000, immutable'
    : 'public, max-age=3600'

  res.writeHead(200, {
    'Content-Type': mime,
    'Content-Length': stat.size,
    'Cache-Control': cacheControl,
  })
  createReadStream(filePath).pipe(res)
  return true
}

// Dynamic import so we get the built handler
const { default: app } = await import('./dist/server/server.js')

if (!app || typeof app.fetch !== 'function') {
  console.error('ERROR: dist/server/server.js did not export a valid fetch handler')
  process.exit(1)
}

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  // The theme editor frames a page of this app, so same origin stays allowed.
  'X-Frame-Options': 'SAMEORIGIN',
  'Content-Security-Policy': "frame-ancestors 'self'",
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  // Browsers ignore this over plain HTTP, so it only takes effect behind TLS.
  'Strict-Transport-Security': 'max-age=31536000',
}

const PRIVATE_ADDRESS =
  /^(::1$|f[cd][0-9a-f]{2}:|(::ffff:)?(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.))/i

// The address that the sign-in and form limits count by. Anyone can write an X-Forwarded-For,
// so it is read only from a proxy on a private network, and only the entry that proxy added.
// ponytail: assumes one proxy. With a CDN in front of it, the last entry is the CDN's address;
// make the number of trusted hops a setting if that happens.
function clientAddress(req) {
  const socket = req.socket.remoteAddress ?? ''
  const forwarded = req.headers['x-forwarded-for']
  if (forwarded && PRIVATE_ADDRESS.test(socket)) return String(forwarded).split(',').at(-1).trim()
  return socket
}

async function handle(req, res) {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) res.setHeader(name, value)

  let url
  try {
    url = new URL(req.url ?? '/', `http://${req.headers.host ?? `localhost:${PORT}`}`)
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain' })
    res.end('Bad Request')
    return
  }

  // Serve static files from dist/client/ before hitting the SSR handler
  if (req.method === 'GET' || req.method === 'HEAD') {
    if (tryServeStatic(url.pathname, res)) return
  }

  const headers = new Headers()
  for (const [key, val] of Object.entries(req.headers)) {
    if (val == null) continue
    if (Array.isArray(val)) {
      for (const v of val) headers.append(key, v)
    } else {
      headers.set(key, val)
    }
  }

  headers.set('x-forwarded-for', clientAddress(req))

  const hasBody = req.method !== 'GET' && req.method !== 'HEAD'
  const webRequest = new Request(url.href, {
    method: req.method,
    headers,
    ...(hasBody ? { body: req, duplex: 'half' } : {}),
  })

  const webResponse = await app.fetch(webRequest)

  // Forward status + headers
  const resHeaders = {}
  for (const [k, v] of webResponse.headers.entries()) {
    resHeaders[k] = v
  }
  // The loop above keeps one value per name, and a response can set several cookies.
  const cookies = webResponse.headers.getSetCookie()
  if (cookies.length > 0) resHeaders['set-cookie'] = cookies
  res.writeHead(webResponse.status, resHeaders)

  // Stream body
  if (webResponse.body) {
    const reader = webResponse.body.getReader()
    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        res.write(Buffer.from(value))
      }
    } finally {
      reader.releaseLock()
    }
  }
  res.end()
}

// Nothing a request holds may take the process down with it.
const server = createServer((req, res) => {
  handle(req, res).catch((err) => {
    console.error('[server] Handler error:', err)
    if (res.headersSent) return res.destroy()
    res.writeHead(500, { 'Content-Type': 'text/plain' })
    res.end('Internal Server Error')
  })
})

server.listen(PORT, HOST, () => {
  console.log(`[server] Listening on http://${HOST}:${PORT}`)
})

server.on('error', (err) => {
  console.error('[server] Fatal:', err)
  process.exit(1)
})
