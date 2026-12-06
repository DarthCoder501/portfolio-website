import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import { createServer } from 'vite'

test('P01-1+ dev serves both document addresses and preserves module requests', async () => {
  const server = await createServer({
    server: { host: '127.0.0.1', port: 0 },
    logLevel: 'error',
  })
  try {
    // Let the OS assign a port, including when mutation workers run together.
    const http = server.httpServer
    http.listen(0, '127.0.0.1')
    await once(http, 'listening')
    const origin = `http://127.0.0.1:${http.address().port}`
    const get = path => fetch(origin + path, { signal: AbortSignal.timeout(3000) })
    for (const path of ['/', '/index.html', '/?from=profile', '/index.html?from=profile']) {
      const response = await get(path)
      assert.equal(response.status, 200)
      assert.equal(response.headers.get('content-type'), 'text/html; charset=utf-8')
      const html = await response.text()
      assert.match(html, /<script[^>]+src="\/@vite\/client"/)
      assert.match(html, /<h1>Joshua Peguero<\/h1>/)
    }
    // Other virtual modules must remain available to downstream Vite plugins.
    const unresolved = await server.environments.client.pluginContainer.resolveId('virtual:unregistered')
    assert.equal(unresolved, null)
    const entry = await get('/src/entry.tsx')
    assert.equal(entry.status, 200)
    assert.match(entry.headers.get('content-type'), /javascript/)
    assert.match(await entry.text(), /base\.css/)
  } finally {
    await server.close()
  }
})
