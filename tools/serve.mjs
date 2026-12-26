// A small static server for local use. It listens on this computer only.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = normalize(fileURLToPath(new URL('..', import.meta.url)))
const port = Number(process.env.PORT) || 4180
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.md': 'text/plain' }

const server = createServer(async (req, res) => {
  const fail = code => { res.writeHead(code, { 'content-type': 'text/plain' }); res.end(code === 404 ? 'Not found' : 'Bad request') }
  let path
  try { path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname) } catch { return fail(400) }
  if (path.endsWith('/')) path += 'index.html'
  const file = normalize(join(root, path))
  if (!file.startsWith(root.endsWith(sep) ? root : root + sep) || path.split('/').some(part => part.startsWith('.'))) return fail(404)
  try {
    const body = await readFile(file)
    res.writeHead(200, { 'content-type': `${types[extname(file)] || 'application/octet-stream'}; charset=utf-8`, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' })
    res.end(body)
  } catch { fail(404) }
})
server.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? `Port ${port} is in use. Try PORT=4181 npm start` : error.message)
  process.exit(1)
})
server.listen(port, '127.0.0.1', () => console.log(`Daily Discovery is running at http://127.0.0.1:${port}`))
