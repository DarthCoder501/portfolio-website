import { resolve } from 'node:path'
import { defineConfig, normalizePath } from 'vite'
import { renderDocument } from './scripts/render'

const index = normalizePath(resolve('index.html'))

export default defineConfig({
  base: '',
  plugins: [{
    name: 'portfolio-document',
    // Give Vite the rendered document as its HTML entry so the production
    // stylesheet and module URLs go through the normal asset pipeline.
    resolveId(id) {
      if (id.replaceAll('\\', '/') === index) return index
    },
    load(id) {
      if (id === index) return renderDocument()
    },
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const path = String(request.url).split('?')[0]
        if (path !== '/' && path !== '/index.html') return next()
        const html = await server.transformIndexHtml(path, renderDocument())
        response.setHeader('Content-Type', 'text/html; charset=utf-8')
        response.end(html)
      })
    },
  }],
})
