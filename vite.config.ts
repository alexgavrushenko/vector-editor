import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import prettier from 'vite-plugin-prettier'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    prettier({
      include: ['src/**/*.{ts,tsx,js,jsx}'],
      exclude: ['node_modules/**', 'dist/**'],
    })
  ],
  define: {
    global: 'globalThis',
  },
  optimizeDeps: {
    include: ['@iarna/toml']
  }
})
