import {review} from './clubEvidence.mjs'
// Publish only competition codes and rule summaries, never private club data.
import {readFileSync,writeFileSync} from 'node:fs'
import {createServer} from 'vite'
const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false},appType:'custom',optimizeDeps:{noDiscovery:true}})
const {domesticRules,pilotRules,cupDefinition,europeanOrder}=await server.ssrLoadModule('/src/engine/club/index.ts')
const {generatedEntries,databaseVersion}=await server.ssrLoadModule('/src/club/database.ts')
const {hasFormat,opensLater}=await server.ssrLoadModule('/src/club/bridge.ts')
await server.close()
const starts=['2026-01-01','2026-07-01']
const totals=[],matrix=new Map()
const tieNames={gd:'GD',gf:'GF',won:'wins',awayGoals:'away goals',awayWins:'away wins',
  headPoints:'H2H points',headGd:'H2H GD',headGoals:'H2H goals',headAwayGoals:'H2H away goals',headWins:'H2H wins',
  oppPoints:'opponents’ points',oppGd:'opponents’ GD',oppGf:'opponents’ GF'}
const order=criteria=>(criteria??['gd','gf']).filter(Boolean).map(c=>tieNames[c]??c).join(', ')
function tieOrder(rule){
  return order(rule.order)+(rule.twoClubOrder?' (two clubs use '+order(rule.twoClubOrder)+')':'')
}
function describe(values,separator) {
  if(values.length===2 && values[0].endsWith(separator+values[1])) return values[0]
  return values.join(' or ')||'—'
}
function format(rule){
  if(rule.championship==='periods')return 'Two periods of 11 + 5 games, conditional deciders'
  const s=rule.split
  const parts=[rule.size+' clubs × '+(rule.legs??2)+(rule.legs===1?' meeting':' meetings')+' per pairing']
  if(s) parts.push('groups '+s.sizes.join('/')+' × '+[s.legs].flat().join('/')+' ('+[s.carry].flat().join('/')+')')
  if(s?.chanceLiga) parts.push('seeded split')
  if(s?.knockout!=null) parts.push('placement knockout')
  if(rule.championship==='titlePool')parts.push('neutral title decider or title pool')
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
    const rule=rules[code],cup=cupDefinition(code,start)
    if(status!=='history'){
      hosts.add(code.split('.')[0])
      stats[rule?'leagues':'cups']++
    }
    const row=matrix.get(code)??{calendar:e.season.length===4?'annual':'cross-year',formats:[],routes:[],criteria:[]}
    row[start]=({now:'Partial',later:'Partial next',history:'Historical'})[status]
    if(rule){
      const criteria=tieOrder(rule), nextCriteria=tieOrder(later[code])
      const ranking=criteria===nextCriteria?criteria:criteria+' → '+nextCriteria
      if(!row.criteria.includes(ranking))row.criteria.push(ranking)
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
const classes=['Verified regulations','Partially verified','Provisional','Historical only']
const rows=[...matrix.keys()].sort().map(code=>{
  const row=matrix.get(code)
  const ratings=starts.map(start=>row[start] && review(code,row[start],start))
  const description=ratings.filter(Boolean).sort((a,b)=>classes.indexOf(a[0])-classes.indexOf(b[0]))[0]
  const grade=ratings.map((item,i)=>item?item[0]+(row[starts[i]]==='Partial next'?' †':''):'—')
  const path=/^ENG\.[78]\./.test(code)?'1 + 4-team playoff → tier '+(Number(code[4])-1)+' with all groups':
    code.startsWith('LVA.4.')?'Top two → national finals with all groups':describe(row.routes,' then ')
  const gaps=[...new Set(ratings.filter(Boolean).filter(r=>r===description||r[0]==='Historical only').map(r=>r[2]))].join('. ')
  return [code,...grade,row.calendar,describe(row.formats,' → '),describe(row.criteria,' → '),path,description[1],gaps]
})
for(const [name,phase,path] of [
  ['cl','8 games, four pots','29 direct + 5 champions + 2 league'],
  ['el','8 games, four pots','13 direct + 12 playoff + 11 transfers'],
  ['co','6 games, six pots','5 champions + 19 main + 12 transfers']
]) rows.push(['UEFA.'+name,classes[1],classes[1],'cross-year','36 clubs, '+phase,order(europeanOrder),path,
  'Access, seed bands, transfers, Art 18 and Annex D','Pre-start coefficients, January cards, venue and TV declarations'])
const summary=starts.map((start,i)=>[start,...classes.map(grade=>rows.filter(row=>row[i+1].startsWith(grade)).length)])
const lines=[
  '# C4.5 competition accuracy matrix','',
  'One row for every competition code across both C0.6 starts. See [season evidence](C45-SOURCES.md) by association and [test results](C45-HANDOFF.md). Grades refer to documented regulations, independent of simulation completion.','',
  '| Start | '+classes.join(' | ')+' |','| --- | ---: | ---: | ---: | ---: |',
  ...summary.map(row=>'| '+row.join(' | ')+' |'),'',
  '**Verified regulations** requires a complete edition rulebook, inputs and independent checks for all material paths. No whole competition meets that threshold. **Partially verified** has at least one identified official check. **Provisional** has a playable model with insufficient edition evidence. **Historical only** retains records without simulated progression. A dash means absent. A dagger means the first incomplete edition is deferred.','',
  'Read January before July where formats differ. An arrow marks a modeled change. The check column names the strongest documented scope across starts and applies only to partially verified dates. Unlisted rules, later seasons, licences and projected dates remain provisional. Before the split each club plays the meeting count multiplied by the number of other clubs. Odd fields have byes. Read lower-tier rows for relegations. Exchanges require loaded divisions.','',
  'The regular table column shows implemented criteria after points. H2H uses mutual results, GD is goal difference and GF is goals scored. Missing discipline or coefficient inputs can leave a tie unresolved. Split rules, playoffs and seeded lots can change the final order. Distinct alternatives follow start order.', '',
  '| Code | January 2026 | July 2026 | Calendar | Modeled field and phases | Regular table tiebreaks | Upward or entry route | Evidence scope | Open issue |',
  '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  ...rows.map(row=>'| '+row.join(' | ')+' |'),''
]
writeFileSync('C45-ACCURACY.md',lines.join('\n'))
console.log(rows.length,'distinct codes',summary,totals)
