import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// 5050 sends no CORS headers, so the import dialog reads it through this server. Only the YouTube
// list and single market pages pass, only when the user asks, and no cookies go either way.
const proxy = {
  '^/5050/[a-z]{2}/v2/(c/youtube|market/[a-z0-9-]+)$': {
    target: 'https://5050markets.com',
    changeOrigin: true,
    rewrite: path => path.slice('/5050'.length),
    configure: server => {
      server.on('proxyReq', request => { for (const name of ['cookie', 'referer', 'origin']) request.removeHeader(name) })
      server.on('proxyRes', response => { delete response.headers['set-cookie'] })
    },
  },
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // beUI source imports its helpers as @/lib/... and @/components/...
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { proxy },
  preview: { proxy },
  base: './',
  build: { target: 'es2020', sourcemap: true },
})
