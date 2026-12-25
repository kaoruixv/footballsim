import { cpSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import release from './src/club/release.json'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const publicAssets = ['THIRD-PARTY-NOTICES.txt', 'boundaries', 'flags', 'national-rosters.txt']

export default defineConfig(({ command }) => {
  const outDir = 'dist'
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
          const clubs = 'clubs/' + release.version
          const data = fileURLToPath(new URL('club-data/' + release.version, import.meta.url))
          for (const part of ['2026-01-01', '2026-07-01', 'crests', 'real-rosters', 'slices']) {
            cpSync(resolve(data, part), resolve(dir ?? outDir, clubs, part), { recursive: true })
          }
          for (const asset of publicAssets) {
            const source = fileURLToPath(new URL('public/' + asset, import.meta.url))
            cpSync(source, resolve(dir ?? outDir, asset), { recursive: true })
          }
        },
      },
      {
        name: 'footballsim-local-html',
        transformIndexHtml(html) {
          if (command === 'build') return html
          return html.replace(/^.*<script async src="https:\/\/www\.googletagmanager\.com.*<\/script>.*\n/m, '')
        },
      },
    ],
    worker: { format: 'es' },
    build: {
      outDir,
      rollupOptions: {
        output: {
          // Keep reference records reusable when UI and engine code change.
          manualChunks(id) {
            if ((id.endsWith('.csv?raw') && id.includes('/src/data/')) || /\/historical\/(playerEvidence|internationalPlayerCareers|internationalPlayerAliases|otherInternationalEvidence)\.json$/.test(id)) {
              return 'national-reference'
            }
          },
        },
      },
    },
  }
})
