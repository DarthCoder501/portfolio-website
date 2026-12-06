import { resolve } from 'node:path'
import { defineConfig, normalizePath } from 'vite'
import { renderDocument } from './scripts/render'

const index = normalizePath(resolve('index.html'))

export default defineConfig({
  base: './',
  build: { rollupOptions: { input: index } },
  plugins: [{
    name: 'portfolio-document',
    enforce: 'pre',
    // Give Vite the rendered document as its HTML entry so the production
    // stylesheet and module URLs go through the normal asset pipeline.
    resolveId(id) {
      if (id === index) return index
    },
    load(id) {
      if (id === index) return renderDocument()
    },
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const path = request.url?.split('?')[0]
        if (path !== '/' && path !== '/index.html') return next()
        const html = await server.transformIndexHtml('/index.html', renderDocument())
        response.setHeader('Content-Type', 'text/html; charset=utf-8')
        response.end(html)
      })
    },
  }],
})
