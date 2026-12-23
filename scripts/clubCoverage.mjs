// Publish only competition codes and rule summaries, never private club data.
import {readFileSync,writeFileSync} from 'node:fs'
import {createServer} from 'vite'
const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false},appType:'custom',optimizeDeps:{noDiscovery:true}})
const {domesticRules,pilotRules,cupDefinition}=await server.ssrLoadModule('/src/engine/club/index.ts')
const {generatedEntries,databaseVersion}=await server.ssrLoadModule('/src/club/database.ts')
const {hasFormat,opensLater}=await server.ssrLoadModule('/src/club/bridge.ts')
await server.close()
const starts=['2026-01-01','2026-07-01']
const totals=[],matrix=new Map()
function format(rule){
  if(rule.championship==='periods')return 'Two periods of 11 + 5 games, conditional deciders'
  const s=rule.split
  const parts=[rule.size+' clubs × '+(rule.legs??2)+' meetings per pairing']
  if(s) parts.push('groups '+s.sizes.join('/')+' × '+[s.legs].flat().join('/')+' ('+[s.carry].flat().join('/')+')')
  if(s?.knockout!=null) parts.push('placement knockout')
  if(rule.championship==='four')parts.push('final four')
  if(rule.championship==='tie')parts.push('title and relegation deciders')
  if(rule.excludeAnnulled)parts.push('exclude withdrawals')
  return parts.join(', ')
}
function route(rule){
  const p=rule?.promotion
  if(!p)return '—'
  const parts=[p.automatic+' automatic']
  if(p.ladder)parts.push(p.ladder+'-team ladder')
  if(p.playoff)parts.push(p.playoff+'-team playoff'+(p.includeIncumbent?' with incumbent':''))
  if(p.challenge||p.challenges)parts.push(p.challenges===2?'2 survival ties':'1 survival tie')
  return parts.join(' + ')+' → '+p.to
}
for(const start of starts){
  const {competitions}=JSON.parse(readFileSync('public/clubs/'+databaseVersion+'/'+start+'/index.json'))
  const entries=[...competitions,...generatedEntries(start)]
  const opening=start===starts[0]?2025:2026
  const rules={...pilotRules(opening),...domesticRules(start,opening)}
  const later={...pilotRules(2026),...domesticRules(start,2026)}
  const stats={leagues:0,cups:0,now:0,later:0,history:0}
  const hosts=new Set()
  for(const e of entries) {
    const code=e.competition
    if(code.startsWith('UEFA.'))continue
    const status=!hasFormat(code,start)?'history':opensLater(start,e.season,e.results,code)?'later':'now'
    stats[status]++
    const rule=rules[code],cup=cupDefinition(code)
    if(status!=='history'){
      hosts.add(code.split('.')[0])
      stats[rule?'leagues':'cups']++
    }
    const row=matrix.get(code)??{calendar:e.season.length===4?'annual':'cross-year',formats:[],route:route(rule)}
    row[start]=({now:'Partial',later:'Partial next',history:'Historical'})[status]
    if(rule){
      const f=format(rule), next=format(later[code])
      const label=f===next?f:f+' → '+next
      if(!row.formats.includes(label))row.formats.push(label)
      if(code==='ENG.2')row.route='2 automatic + playoff (4 teams in 2025/26, then 6) → ENG.1'
    }else if(!row.formats.length&&status!=='history'){
      row.formats.push(cup?'Generated knockout'+(cup.rounds[6].legs===2?', two-leg SF':'')+(cup.rounds[5].legs===2?', two-leg QF':''):'C2 knockout')
    }
    matrix.set(code,row)
  }
  totals.push([start,hosts.size,stats.leagues,stats.cups,stats.now,stats.later,stats.history].join(' | '))
}
const lines=[
  '# C3B domestic competition coverage','',
  'The matrix covers all domestic entries in either C0.2 start and the generated options. Each regional group counts separately. The three C2 UEFA competitions are excluded. See [the handoff](C3B-HANDOFF.md) for research, assumptions and tests.','',
  '**Fully implemented — 0 certified.** All playable entries have at least one provisional element. Completing a simulation tests progression, not official rule accuracy.','',
  '| Start | Associations with a playable edition | Partial leagues | Partial cups | Playable at opening | Playable next season | Historical only |',
  '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
  ...totals.map(s=>'| '+s+' |'),'',
  '**Partial** starts with the recorded results or a fresh field. **Partial next** retains an incomplete opening edition without inventing results. Use Next season to begin a simulated edition. **Historical** permits inspection and historical edits only. A dash in a date column means the pack is absent.','',
  'Annual editions turn over on 1 January and cross-year editions on 1 July. The format column lists January first where starts differ. Multipliers count meetings per opponent. Group sizes and meeting counts follow table order. Half rounds up, floor rounds down, and meetings-half uses only games between qualifiers. Zero means no further league games for that group.','',
  'The last column describes promotion to a selected higher division. Relegation mirrors successful promotions. Read the feeder rows to find the exchanges for a top flight. A dash means no upward exchange. Cup fields use the loaded eligible divisions and omit missing paths. Regional destinations, byes, reserve eligibility, tie criteria and generated fixture dates are approximate.','',
  '| Competition | January | July | Calendar | Simulated format | Upward route |',
  '| --- | --- | --- | --- | --- | --- |',
  ...[...matrix.keys()].sort().map(code=>{
    const row=matrix.get(code)
    return '| '+[code,...starts.map(s=>row[s]??'—'),row.calendar,row.formats.join(' or ')||'—',row.route].join(' | ')+' |'
  }),''
]
writeFileSync('C3B-COVERAGE.md',lines.join('\n'))
console.log(matrix.size,'distinct domestic codes',totals)
