import assert from 'node:assert/strict'
import {readFile,readdir,writeFile} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
 const {Calendar}=await server.ssrLoadModule('/src/engine/club/calendar.ts')
 const {knownParentName,reserveTeam,reserveOwner,reserveLevel,reserveTierAllowed,reserveMinimumTier}=await server.ssrLoadModule('/src/engine/club/reserveRules.ts')
 const rows=[]
 for(const date of ['2026-01-01','2026-07-01']){
  const root=new URL('../club-data/c0-18/'+date+'/',import.meta.url)
  const read=async path=>JSON.parse(await readFile(new URL(path,root)))
  const packs=(await Promise.all((await readdir(new URL('core/',root))).filter(f=>f.endsWith('.json')).map(f=>read('core/'+f)))).filter(p=>p.tier!=null)
  const reserves=(await read('reserve.json')).clubs
  const associations=Object.keys((await read('index.json')).associations).sort()
  assert.equal(associations.length,55)
  for(const association of associations){
   const leagues=packs.filter(p=>p.competition.startsWith(association+'.'))
   if(!leagues.length){rows.push({date,association,league:null,teams:[]});continue}
   const options={domesticPolicy:'selective-v3',domesticVersion:7,eloPolicy:'half-year-v6',reserve:reserves.filter(c=>c.association===association)}
   const cal=new Calendar({start:date,seed:1,packs:leagues,settings:{},options,date,played:[],edits:{}})
   const fields=new Map(leagues.map(p=>[p.competition,Object.keys(p.clubs)]))
   for(const p of leagues){
    const teams=Object.values(p.clubs).filter(c=>reserveTeam(c,options)).map(c=>{
     const owner=reserveOwner(cal,c.id)
     const level=reserveLevel(c,options)
     assert(level>=2)
     assert(!reserveTierAllowed(c,association+'.1',options),c.name)
     if(owner){
      assert.notEqual(owner,c.id)
      assert.equal(cal.clubs[owner].association,association)
      assert(!reserveTeam(cal.clubs[owner],options))
      const min=reserveMinimumTier(cal,c.id,fields)
      if(min!==undefined)assert(min>=level)
     }
     return {name:c.name,level,owner:owner?cal.clubs[owner].name:knownParentName(c,options)??null,...(owner?{}:{parentAbsent:true})}
    })
    rows.push({date,association,league:p.competition,teams})
   }
  }
  console.log(date,associations.length,'associations',packs.length,'league systems')
 }
 assert(rows.length>350)
 const teams=rows.flatMap(r=>r.teams), unknown=teams.filter(t=>!t.owner)
 console.log(teams.length,'reserve entries;',teams.filter(t=>t.level>=3).length,'third or lower;',unknown.length,'unresolved parent entries (promotion blocked)')
 if(process.argv.includes('--write'))await writeFile(new URL('../CLUB-RESERVE-CATALOGUE.json',import.meta.url),JSON.stringify(rows,null,2)+'\n')
 else assert.deepEqual(rows,JSON.parse(await readFile(new URL('../CLUB-RESERVE-CATALOGUE.json',import.meta.url))))
 console.log('Unknown:',[...new Set(unknown.map(t=>t.name))].join('; '))
}finally{await server.close()}
