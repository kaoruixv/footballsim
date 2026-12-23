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
  if(s?.positions)parts.push('seeded lower groups')
  if(rule.interzone)parts.push('top two per zone into joint pool, mutual scores retained')
  if(rule.playout)parts.push('survival tie if gap ≤ '+rule.playout.gap)
  if(rule.excludeAnnulled)parts.push('exclude withdrawals')
  return parts.join(', ')
}
function route(rule){
  const p=rule?.promotion
  if(!p)return '—'
  const parts=[p.automatic+' automatic']
  if(p.combined)parts.push(({cross:'two cross-group winners',national:'one national winner',regionalTie:'one from two champions',runners:'shared runners-up path vs incumbent',bestEight:'two from eight across regions'})[p.combined])
  if(p.expansion)parts.push('expansion by '+p.expansion)
  if(p.periods)parts.push('periods '+p.periods.join('/'))
  if(p.automaticGap)parts.push('third automatic if gap > '+p.automaticGap)
  if(p.ladder)parts.push(p.ladder+'-team ladder')
  if(p.playoff)parts.push(p.playoff+'-team playoff'+(p.includeIncumbent?' with incumbent':''))
  if(p.challenge||p.challenges)parts.push(p.challenges===2?'2 survival ties':'1 survival tie')
  return parts.join(' + ')+' → '+p.to
}
const cups={
  'ENG.FA':'Qualifying with replays if tiers 5–6 complete, top two divisions at R3',
  'ENG.EFL':'Preliminary if needed, European byes to R3, two-leg SF',
  'ENG.Shield':'League vs cup, runner-up fallback',
  'GER.Supercup':'League vs cup, runner-up fallback',
  'ESP.Supercup':'Four qualifiers, neutral SF and final',
  'SCO.LeagueCup':'8 groups of 5, shootout bonus, 5 byes to R16'
}
function cupFormat(code,cup) {
  if(cups[code])return cups[code]
  const details=['Generated knockout']
  if(cup?.rounds[5]?.legs===2)details.push('two-leg QF')
  if(cup?.rounds[6]?.legs===2)details.push('two-leg SF')
  if(cup?.draw)details.push(cup.draw)
  if(cup?.minHostGap)details.push('host reversal at two tiers')
  if(cup?.late)details.push(cup.late.source+' at R'+cup.late.round)
  if(cup?.byesToLast16)details.push(cup.byesToLast16+' byes to R16')
  return details.join(', ')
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
    const row=matrix.get(code)??{calendar:e.season.length===4?'annual':'cross-year',formats:[],routes:[]}
    row[start]=({now:'Partial',later:'Partial next',history:'Historical'})[status]
    if(rule){
      const f=format(rule), next=format(later[code])
      const label=f===next?f:f+' → '+next
      if(!row.formats.includes(label))row.formats.push(label)
      const r=route(rule),after=route(later[code])
      const promotion=r===after?r:r+' then '+after
      if(!row.routes.includes(promotion))row.routes.push(promotion)
    }else if(!row.formats.length&&status!=='history'){
      row.formats.push(cupFormat(code,cup))
    }
    matrix.set(code,row)
  }
  totals.push([start,hosts.size,stats.leagues,stats.cups,stats.now,stats.later,stats.history].join(' | '))
}
const lines=[
  '# C4 competition coverage','',
  'The matrix covers all domestic entries in either C0.4 start and the generated options. Each regional group counts separately. The following totals exclude the three UEFA competitions. See [source notes](C4-SOURCES.md) for the scope of verification and [the handoff](C4-HANDOFF.md) for tests and limitations.','',
  '**Fully implemented — 0 certified.** All playable entries have at least one provisional element. Completing a simulation tests progression, not official rule accuracy.','',
  '| UEFA | January 2026 | July 2026 and generated seasons | League phase |',
  '| --- | --- | --- | --- |',
  '| Champions League | Partial, ongoing | Partial, 29 direct + 5 champions path + 2 league path | 36 × 8, 4 pots |',
  '| Europa League | Partial, ongoing | Partial, 13 direct + 12 playoff winners + 11 CL transfers | 36 × 8, 4 pots |',
  '| Conference League | Partial, ongoing | Partial, 5 champions path + 19 main path + 12 EL transfers | 36 × 6, 6 pots |','',
  'Generated draws apply country limits. In all three competitions places 1–8 advance, 9–24 play off and there is no drop-down after the league phase. Access and seeding use approximate historical baselines.','',
  '| Start | Associations with a playable edition | Partial leagues | Partial cups | Playable at opening | Playable next season | Historical only |',
  '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
  ...totals.map(s=>'| '+s+' |'),'',
  '**Partial** starts with the recorded results or a fresh field. **Partial next** retains an incomplete opening edition without inventing results. Use Next season to begin a simulated edition. **Historical** permits inspection and historical edits only. A dash in a date column means the pack is absent.','',
  'Annual editions turn over on 1 January and cross-year editions on 1 July. The format and route columns list January first where starts differ. An arrow between formats or “then” within a route marks a season change. Belgian expansion requires both divisions. Multipliers count meetings per opponent. Group sizes and meeting counts follow table order. Half rounds up, floor rounds down, and meetings-half uses only games between qualifiers. Zero means no further league games for that group.','',
  'The last column describes promotion to a selected higher division. Relegation mirrors successful promotions. Read the feeder rows to find the exchanges for a top flight. A dash means no upward exchange. Cup fields use the loaded eligible divisions and omit missing paths. Regional destinations, byes, reserve eligibility, tie criteria and generated fixture dates are approximate.','',
  '| Competition | January | July | Calendar | Simulated format | Upward route |',
  '| --- | --- | --- | --- | --- | --- |',
  ...[...matrix.keys()].sort().map(code=>{
    const row=matrix.get(code)
    return '| '+[code,...starts.map(s=>row[s]??'—'),row.calendar,row.formats.join(' or ')||'—',row.routes.join(' or ')||'—'].join(' | ')+' |'
  }),''
]
writeFileSync('C4-COVERAGE.md',lines.join('\n'))
console.log(matrix.size,'distinct domestic codes',totals)
