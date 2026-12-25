import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const api = 'http://localhost:' + (process.env.PORTA ?? 3340)
export default defineConfig({
  plugins: [react()],
  server: { port: 3349, proxy: { '/api': api } },
})
