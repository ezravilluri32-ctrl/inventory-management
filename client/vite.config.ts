import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    headers: {
      'Permissions-Policy': 'unload=*',
    },
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
  preview: {
    headers: {
      'Permissions-Policy': 'unload=*',
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    clearMocks: true,
    restoreMocks: true,
  },
})
