import { appendFileSync, cpSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import release from './src/club/release.json'
import {clubBulkData} from './scripts/clubBulkData.mjs'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const publicAssets = ['THIRD-PARTY-NOTICES.txt', 'boundaries', 'competition-logos', 'flags', 'national-rosters.txt']

const clubs = 'clubs/' + release.version
const data = fileURLToPath(new URL('club-data/' + release.version, import.meta.url))
const profileData = fileURLToPath(new URL('club-data/profiles', import.meta.url))
const snapshots = ['2026-01-01', '2026-07-01']

// Build a searchable directory without transferring match or squad packs at setup.
function catalogue(start: string) {
  const read = (part: string) => JSON.parse(readFileSync(resolve(data, start, part + '.json'), 'utf8'))
  const index = read('index')
  for (const entry of index.competitions) {
    const clubs = Object.values(read('core/' + entry.competition).clubs) as import('./src/club/contract').Club[]
    entry.members = clubs.sort((a,b) => (b.elo ?? 0) - (a.elo ?? 0))
      .map(({id,name,profile}) => ({id,name,crest:profile?.crest,identityReview:profile?.identityReview}))
  }
  return JSON.stringify(index)
}

// Club-only projections never select a national squad. A shared save read
// awaits prepareSelections before reviewing national history. The synchronous
// national and combined simulation workers still embed their own evidence.
function deferNationalSelections(worker=false):Plugin {
  let enabled=!worker
  return {
    name:'defer-national-selections',
    enforce:'pre',
    apply:'build',
    buildStart({input}){
      if(worker)enabled=Object.values(input).some(file=>file.endsWith('/club/projection.worker.ts'))
    },
    resolveId(source,importer,options) {
      if(enabled && !options.ssr && importer && /(?:^|\/)selectionSource$/.test(source))
        return fileURLToPath(new URL('src/data/selectionSource.browser.ts',import.meta.url))
    }
  }
}

export default defineConfig(({ command,mode }) => {
  const personal = mode === 'private'
  const outDir = personal ? 'dist-personal' : 'dist'
  // Apply to the UI and both workers. Private files must be excluded before
  // bundling, even when a user has played a private save on this computer.
  const exclusions=command==='build'&&!personal
    ?[{find:/^\.\/(?:startResults|extraLeagueScores|extraLeagueScoresV3|extraLeagueScoresV4|extraLeagueScoresV5|extraLeagueScoresV6|extraLeagueScoresV7|splitLeagueScoresV3)\.json$/,replacement:fileURLToPath(new URL('scripts/noPrivateScores.json', import.meta.url))}]
    :[]
  return {
    base: './',
    ...(command === 'serve' && process.env.FOOTBALLSIM_QA_CACHE_DIR ? {cacheDir:process.env.FOOTBALLSIM_QA_CACHE_DIR} : {}),
    resolve:{alias:exclusions},
    publicDir: command === 'build' ? false : 'public',
    plugins: [
      deferNationalSelections(),
      react(),
      tailwindcss(),
      {
        name: 'footballsim-release-assets',
        apply: 'build',
        writeBundle({ dir }) {
          for (const part of [...snapshots, 'crests', 'real-rosters', 'slices']) {
            cpSync(resolve(data, part), resolve(dir ?? outDir, clubs, part), { recursive: true })
          }
          cpSync(profileData, resolve(dir ?? outDir, 'club-profiles'), { recursive:true })
          const target = resolve(dir ?? outDir, clubs, 'catalogue')
          mkdirSync(target, { recursive:true })
          for (const start of snapshots) {
            writeFileSync(resolve(target, start + '.json'), catalogue(start))
            const bulkTarget=resolve(dir ?? outDir,clubs,'bulk',start)
            mkdirSync(bulkTarget,{recursive:true})
            for(const kind of ['core','slices'])writeFileSync(resolve(bulkTarget,kind+'.json'),clubBulkData(data,start,kind))
          }
          for (const asset of publicAssets) {
            const source = fileURLToPath(new URL('public/' + asset, import.meta.url))
            cpSync(source, resolve(dir ?? outDir, asset), { recursive: true })
          }
          if (personal) {
            appendFileSync(resolve(dir ?? outDir, 'THIRD-PARTY-NOTICES.txt'),
              '\nPrivate league results from Football-Data (https://football-data.co.uk/) and open-matchday (https://github.com/L1nu-X/open-matchday), with feeds from Soccerway, OpenLigaDB and ESPN. For private use.\n')
          }
        },
      },
      {
        name: 'footballsim-local-html',
        configureServer(server) {
          server.middlewares.use((req,res,next) => {
            const url=req.url?.split('?')[0]
            if(url?.startsWith('/club-profiles/')) { req.url='/club-data/profiles/'+url.slice('/club-profiles/'.length); return next() }
            if (!url?.startsWith('/' + clubs + '/')) return next()
            const part=url.slice(clubs.length + 2)
            const bulk=/^bulk\/(2026-01-01|2026-07-01)\/(core|slices)\.json$/.exec(part)
            if(bulk){res.setHeader('Content-Type','application/json');res.end(clubBulkData(data,bulk[1],bulk[2]));return}
            const snapshot=snapshots.find(date=>part==='catalogue/'+date+'.json')
            if (snapshot) {
              res.setHeader('Content-Type','application/json')
              res.end(catalogue(snapshot))
              return
            }
            if (part.startsWith('crests/') || snapshots.some(date=>part.startsWith(date+'/')) ||
              part.startsWith('real-rosters/') || part.startsWith('slices/')) {
              req.url='/club-data/'+release.version+'/'+part
            }
            next()
          })
        },
        transformIndexHtml(html) {
          if (command === 'build') return html
          return html.replace(/^.*<script async src="https:\/\/www\.googletagmanager\.com.*<\/script>.*\n/m, '')
        },
      },
    ],
    worker: { format: 'es', plugins:()=>[deferNationalSelections(true)] },
    build: {
      outDir,
      rollupOptions: {
        output: {
          // Keep reference records reusable when UI and engine code change.
          manualChunks(id) {
            if(id.endsWith('/nationalSelections.csv?raw'))return 'national-selections'
            if ((id.endsWith('.csv?raw') && id.includes('/src/data/')) || /\/historical\/(playerEvidence|internationalPlayerCareers|internationalPlayerAliases|otherInternationalEvidence)\.json(?:\?raw)?$/.test(id)) {
              return 'national-reference'
            }
          },
        },
      },
    },
  }
})
