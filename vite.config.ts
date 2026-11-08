import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/Matjari_-Pro/',
  plugins: [react()],
  build: { outDir: 'dist', sourcemap: false },
})
