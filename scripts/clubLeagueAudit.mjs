import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {createServer} from 'vite'

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const {resolveSelection,uefaBundle}=await server.ssrLoadModule('/src/club/bridge.ts')
  const {sharedRoute}=await server.ssrLoadModule('/src/engine/club/federations.ts')
  const {defaultDomesticVersion,leagueRulesFor}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {reserveTierAllowed}=await server.ssrLoadModule('/src/engine/club/reserveRules.ts')
  const reserves=JSON.parse(await readFile('CLUB-RESERVE-CATALOGUE.json'))
  const rows=['start,association,league,clubs,UEFA_only,format,carry,route,regional,parallel_groups,reserves,unresolved_parents,absent_parents,eligible_by_ceiling,provisional']
  for(const start of ['2026-01-01','2026-07-01']){
    const root='club-data/c0-18/'+start+'/'
    const {competitions,associations}=JSON.parse(await readFile(root+'index.json'))
    const leagues=competitions.filter(p=>p.tier!==null)
    const rules=leagueRulesFor(start,start==='2026-01-01'?2025:2026,{domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v4'})
    const linked=resolveSelection({'UEFA.cl':'background'},start)
    for(const code of uefaBundle)assert.deepEqual(resolveSelection({[code]:'background'},start),linked)
    assert.deepEqual(resolveSelection(linked,start),linked)
    assert(!Object.values(linked).includes('detailed'))
    assert.equal(Object.keys(associations).length,55)
    let missing=0,regional=0,teams=0
    const seen=new Set()
    for(const host of Object.keys(associations).sort()){
      const field=leagues.filter(p=>p.competition.startsWith(host+'.'))
      if(!field.length){
        assert.equal(host,'LIE')
        assert(linked['LIE.Cup'])
        rows.push([start,host,'Swiss pyramid',0,'cup only','none','','LIE.Cup','','',0,0,0,0,''].join(','))
      }
      for(const {competition:code,tier,teams:size} of field.sort((a,b)=>a.competition.localeCompare(b.competition,'en'))){
        const rule=rules[code]
        const p=JSON.parse(await readFile(root+'core/'+code+'.json'))
        const ids=Object.keys(p.clubs)
        assert.equal(ids.length,size,code)
        for(const id of ids){assert(!seen.has(id),code+' duplicate '+id);seen.add(id)}
        const same=field.filter(g=>g.tier===tier)
        const group=code.split('.').length>2
        if(group)regional++
        const catalogue=reserves.find(r=>r.date===start&&r.league===code)
        assert(catalogue,code)
        const teamsHere=catalogue.teams
        teams+=teamsHere.length
        const to=rule?.promotion?.to
        let ceiling=0
        for(const team of teamsHere){
          const club=Object.values(p.clubs).find(c=>c.name===team.name)
          assert(club)
          assert(!reserveTierAllowed(club,host+'.1',{domesticPolicy:'selective-v4'}))
          if((to||sharedRoute(code))&&team.owner&&!team.parentAbsent&&reserveTierAllowed(club,to??sharedRoute(code),{domesticPolicy:'selective-v4'}))ceiling++
        }
        const loaded=resolveSelection({[code]:'detailed'},start)
        assert.equal(loaded[code],'detailed')
        for(const upper of field.filter(g=>g.tier<tier))
          assert.equal(loaded[upper.competition],'background',code+' -> '+upper.competition)
        assert.equal(Object.values(loaded).filter(l=>l==='detailed').length,1)
        if(!rule)missing++
        else{
          assert.equal(rule.size,size,code)
          if(rule.split)assert.equal(rule.split.sizes.reduce((a,b)=>a+b),size,code)
          if(to){
            assert.equal(rules[to]?.calendar,rule.calendar,code)
            assert.equal(Number(to.split('.')[1]),tier-1,code)
          }
          if(rule.interzone)assert.equal(rules[rule.interzone]?.interzone,code)
          for(const other of same.filter(g=>rules[g.competition]))
            assert.equal(linked[other.competition],linked[code],code)
        }
        const special=sharedRoute(code)??(/^ENG\.[78]\./.test(code)?'NLS':code==='NED.3'?'reserve only':code.startsWith('LVA.4.')?'zone finals':undefined)
        const route=to??special??(tier===1?'top':rule?'closed':'records only')
        const format=!rule?'records only':rule.split?'split '+rule.split.sizes.join('/'):rule.championship??'league'
        rows.push([start,host,code,size,linked[code]??'records only',format,[rule?.split?.carry].flat().join('/'),route,
          rule?.promotion?.combined??rule?.interzone??(group?'regional':''),same.length,teamsHere.length,
          teamsHere.filter(t=>!t.owner).length,teamsHere.filter(t=>t.parentAbsent).length,ceiling,rule?.provisional?'yes':''].join(','))
      }
    }
    console.log(start,{associations:55,leagues:leagues.length,regional,recordsOnly:missing,reserves:teams})
  }
  const output=rows.join('\n')+'\n'
  if(process.argv.includes('--write'))await writeFile('R3-LEAGUES.csv',output)
  else assert.equal(await readFile('R3-LEAGUES.csv','utf8'),output)
}finally{await server.close()}
