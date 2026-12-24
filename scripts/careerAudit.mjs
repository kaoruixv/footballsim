import {createServer} from 'vite'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const report=new URL('../docs/international-career-gaps.csv',import.meta.url)
const csv=value=>/[",\n]/.test(value)?'"'+value.replaceAll('"','""')+'"':value
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try {
  const {getPlayerIndex}=await server.ssrLoadModule('/src/data/players.ts')
  const {ALL_NATION_LIST}=await server.ssrLoadModule('/src/data/nations.ts')
  const names=new Map(ALL_NATION_LIST.map(team=>[team.id,team.name]))
  const lines=['missing,nation,player,debutYear,latestKnownCapYear,playerId']
  const counts={complete:0,uncapped:0,worldCupOnly:0,missingDebut:0,missingFinalCap:0}
  for(const player of getPlayerIndex().players){
    if(player.source==='placeholder')continue
    const career=player.internationalCareer
    if(player.worldCupOnly){counts.worldCupOnly++;continue}
    if(player.uncapped){counts.uncapped++;continue}
    if(career?.debutYear && career.finalCapYear){counts.complete++;continue}
    const debut=career?.debutYear
    const latest=career?.finalCapYear??player.capYears?.at(-1)??debut
    const missing=debut?'Final cap':career?.finalCapYear?'Debut':'Debut and final cap'
    counts[debut?'missingFinalCap':'missingDebut']++
    lines.push([missing,names.get(career?.capNationId??player.nationId),
      player.name,debut??'',latest??'',player.id].map(csv).join(','))
  }
  const output=lines[0]+'\n'+lines.slice(1).sort().join('\n')+'\n'
  if(process.argv.includes('--write'))writeFileSync(report,output)
  else assert(readFileSync(report,'utf8')===output,'Run node scripts/careerAudit.mjs --write to refresh the list of incomplete careers')
  console.log(counts)
} finally {
  await server.close()
}
