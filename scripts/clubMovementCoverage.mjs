import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {createServer} from 'vite'
// Explicit, narrow exceptions: do not infer a promotion route from a tier number
// or invent registrations for an unavailable feeder. Specialized routes are
// separately exercised by the named engine regressions.
const special=[
 {codes:'GRE.3.1 GRE.3.2 GRE.3.3 GRE.3.4 GRE.3.5 GRE.3.6',start:'2026-01-01',test:'clubEastDepth161.mjs',reason:'Gamma Ethniki regional promotion groups and linked Super League 2 admissions (gamma.ts)'},
 {codes:'ENG.7.isthmian ENG.7.northern-premier-league ENG.7.southern-central ENG.7.southern-south ENG.8.isthmian-north ENG.8.isthmian-south-central ENG.8.isthmian-south-east ENG.8.northern-east ENG.8.northern-midlands ENG.8.northern-west ENG.8.southern-central ENG.8.southern-south',test:'clubDomesticRegional.mjs',reason:'English regional exchange uses all groups and geographical allocation'},
 {codes:'NZL.2.central NZL.2.north NZL.2.south NZL.3.canterbury NZL.3.central NZL.3.nelson NZL.3.north NZL.3.otago',test:'clubDomesticNZ.mjs',reason:'2026 championship qualification and provisional post-reform same-region exchange'},
 {codes:'RUS.3.gold RUS.3.silver RUS.4.1 RUS.4.2 RUS.4.3 RUS.4.4',test:'clubRussianPyramid.mjs',reason:'Russian phase exchange, regional licensing and summer/winter boundary'},
 {codes:'CHN.3 JPN.4 KOR.3 KOR.4',test:'clubDomesticAfc.mjs',reason:'Specialized AFC reserve, licence, admission and feeder pathway'},
 {codes:'GRE.3.1 GRE.3.2 GRE.3.3 GRE.3.4 GRE.3.5 GRE.3.6',start:'2026-01-01',test:'clubGamma.mjs',reason:'Greek Gamma Ethniki six-group exchange uses gammaExchange in gamma.ts'},
]
const russianCandidates='RUS.5.central-1 RUS.5.central-2 RUS.5.moscow RUS.5.moscow-region RUS.5.north-west RUS.5.petersburg RUS.5.south RUS.5.volga'
const russianApplications='RUS.5.golden-ring RUS.5.siberia RUS.5.ural-west-siberia'
const held=[
 {codes:russianCandidates,reason:'Candidate directory only; unverified professional eligibility',candidate:true},
 {codes:russianApplications,start:'2026-01-01',reason:'January candidate directory only; later verified amateur fields must not be backdated',candidate:true},
 {codes:'CZE.4.a CZE.4.b CZE.4.c CZE.4.d CZE.4.e CZE.4.f',start:'2026-07-01',reason:'Verified feeder fields; reciprocal movement awaits reserve eligibility and regional relegation allocation',evidence:/withheld|held/i},
 {codes:'MDA.3',start:'2026-07-01',reason:'Verified 16-club feeder field; licence and automatic admission not established',evidence:/licence/i},
 {codes:'USA.2 USA.3 USA.3.nextpro',reason:'Closed independent North American competitions; no sporting pyramid exchange'},
 {codes:'NED.3',reason:'Professional admission is not unconditional sporting promotion; reserve rules are separately implemented'},
 {codes:'LVA.4.central LVA.4.east LVA.4.north LVA.4.west',reason:'Regional finals implemented; national promotion requires rotation and licensing decisions (regional.ts)'},
 {codes:'SVK.3.stred SVK.3.vychod SVK.3.zapad',start:'2026-07-01',reason:'June SFZ draw confirmed; upper admission, reserve separation and vacancies unresolved in domesticExpansion.json'},
]
special.push({codes:russianApplications,start:'2026-07-01',test:'clubRussianPyramid.mjs',reason:'Verified amateur application pathways subject to projected professional licensing',application:true})
const lookup=(groups,code,start)=>groups.find(g=>(!g.start||g.start===start)&&g.codes.split(' ').includes(code))
const server=await createServer({logLevel:'error',optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
 const {generatedEntries}=await server.ssrLoadModule('/src/club/database.ts')
 const {hasFormat,resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
 const {leagueRulesFor,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const {sharedRoute}=await server.ssrLoadModule('/src/engine/club/federations.ts')
 const {expansionPack}=await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts')
 const {promotionPlaces}=await server.ssrLoadModule('/src/engine/club/pools.ts')
 const options={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9'}
 const failures=[]
 const require=(ok,code,why)=>{if(!ok)failures.push(`${code}: ${why}`)}
 for(const start of ['2026-01-01','2026-07-01']){
   const index=JSON.parse(readFileSync(`club-data/c0-18/${start}/index.json`))
   const entries=[...index.competitions,...generatedEntries(start,true)].filter(e=>e.tier!==null)
   const codes=new Set(entries.map(e=>e.competition))
   require(codes.size===entries.length,start,'duplicate league IDs')
   const counts={playable:0,pool:0,direct:0,special:0,held:0,top:0}
   for(const {competition:code,tier,season} of entries){
     const key=`${start}/${code}`
     const settings=resolveSelection({[code]:'detailed'},start)
     require(hasFormat(code,start)&&!!settings[code],key,'no selectable league format')
     const year=Number(season.slice(0,4))
     const rules=leagueRulesFor(start,year,options)
     const rule=rules[code]
     if(!rule){failures.push(`${key}: missing opening league rule`);continue}
     if(settings[code]==='database-only')counts.pool++;else counts.playable++
     if(tier===1){counts.top++;continue}
     const route=rule.promotion
     if(route||rule.feederTarget||sharedRoute(code)){
       counts.direct++
       const target=route?.to??rule.feederTarget??sharedRoute(code)
       const dest=rules[target]
       const regional=Object.keys(rules).filter(c=>c.startsWith(target+'.'))
       require(!!dest||regional.length>0,key,`unknown promotion target ${target}`)
       require(Number(target.split('.')[1])===tier-1,key,`non-adjacent promotion target ${target}`)
       require(!!settings[target]||regional.some(c=>settings[c]),key,`target ${target} not linked by selection`)
       if(route){
         require(Number.isInteger(route.automatic)&&route.automatic>=0,key,'invalid automatic promotion count')
         require(promotionPlaces(route)<(rule.size??Infinity),key,'promotion count exhausts league')
         if(dest)require(dest.calendar===rule.calendar,key,'unreviewed cross-calendar generic exchange')
       }
     }else if(lookup(special,code,start)){
       const entry=lookup(special,code,start);counts.special++
       require(existsSync('scripts/'+entry.test),key,'specialized movement regression missing')
       if(entry.application)require(expansionPack(start,code)?.rules?.candidatesOnly!==true,key,'application pool is only a candidate directory')
     }else if(lookup(held,code,start)){
       const entry=lookup(held,code,start);counts.held++
       if(entry.candidate)require(settings[code]==='database-only'&&expansionPack(start,code)?.rules?.candidatesOnly===true,key,'candidate hold must match source pack')
       if(entry.evidence)require(settings[code]==='database-only'&&entry.evidence.test(expansionPack(start,code)?.rules?.note??''),key,'feeder hold must match source pack')
       console.log('Documented exception',key,entry.reason)
     }
     else failures.push(`${key}: lower league has neither movement route nor explicit exception`)
   }
   // Validate every effective future generic route, not only the startup rules.
   for(const year of [2026,2027,2028,2030]){
     const rules=leagueRulesFor(start,year,options)
     for(const [code,rule] of Object.entries(rules))if(rule.promotion){
       const r=rule.promotion, key=`${start}/${year}/${code}`
       require(!!rules[r.to]||Object.keys(rules).some(c=>c.startsWith(r.to+'.')),key,`missing future target ${r.to}`)
       require(Number.isInteger(r.automatic)&&r.automatic>=0,key,'invalid future automatic count')
       require(Number(r.to.split('.')[1])===Number(code.split('.')[1])-1,key,'future route skips tier')
     }
   }
   console.log(start,counts)
 }
 for(const x of failures)console.error(x)
 assert.equal(failures.length,0,'Strict global movement coverage: missing or inconsistent routes')
 console.log('PASS strict global movement coverage (documented exceptions reported above)')
}finally{await server.close()}

// Keep the presentation audit part of the mandatory movement gate.
await import('./clubRelegationCoverage.mjs')
