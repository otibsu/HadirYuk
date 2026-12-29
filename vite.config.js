import { defineConfig } from 'vite'
import { voiceAssets } from './voice-assets.mjs'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
export default defineConfig(({ mode }) => ({
  root: 'web',
  publicDir: resolve('public'),
  base: './',
  plugins: [
    react(),
    {
      name: 'racik-voice',
      apply: 'serve',
      configureServer() {
        voiceAssets('public')
      },
    },
  ],
  resolve: { alias: { '@': resolve('.') } },
  build: {
    outDir: resolve(mode === 'pages' ? 'docs' : 'dist'),
    emptyOutDir: true,
    rolldownOptions: {
      output: {
        chunkFileNames: (chunk) =>
          chunk.name.startsWith('_') ? 'assets/runtime-[hash].js' : 'assets/[name]-[hash].js',
      },
    },
  },
}))
