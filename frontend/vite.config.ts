import { defineConfig } from 'vite'

// Browser requests stay on the frontend origin; Vite forwards only /api.
const proxy = { '/api': 'http://127.0.0.1:8000' }

export default defineConfig({
  server: { host: '127.0.0.1', port: 5173, strictPort: true, proxy },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true, proxy },
})
