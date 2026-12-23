import { cpSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import clubRelease from './src/club/release.json'

const publicAssets = ['THIRD-PARTY-NOTICES.txt', 'boundaries', 'flags']

export default defineConfig(({ command, mode }) => {
  const privateMode = mode === 'private'
  const outDir = privateMode ? 'dist-private' : 'dist'
  return {
    base: './',
    publicDir: command === 'build' ? false : 'public',
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'footballsim-release-assets',
        apply: 'build',
        writeBundle({ dir }) {
          for (const asset of publicAssets) {
            const source = fileURLToPath(new URL('public/' + asset, import.meta.url))
            cpSync(source, resolve(dir ?? outDir, asset), { recursive: true })
          }
          if (privateMode) {
            const asset = 'clubs/' + clubRelease.version
            const source = fileURLToPath(new URL('public/' + asset, import.meta.url))
            if (existsSync(source)) cpSync(source, resolve(dir ?? outDir, asset), { recursive: true })
          }
        },
      },
      {
        name: 'footballsim-local-html',
        transformIndexHtml(html) {
          if (!privateMode && command === 'build') return html
          return html.replace(/^.*<script async src="https:\/\/www\.googletagmanager\.com.*<\/script>.*\n/m, '')
        },
      },
    ],
    build: {
      outDir,
      rollupOptions: {
        output: {
          // Keep reference records reusable when UI and engine code change.
          manualChunks(id) {
            if ((id.endsWith('.csv?raw') && id.includes('/src/data/')) || id.endsWith('/historical/playerEvidence.json')) {
              return 'national-reference'
            }
          },
        },
      },
    },
  }
})
