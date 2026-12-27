import assert from 'node:assert/strict'
import {readFile,readdir,writeFile} from 'node:fs/promises'
import {createServer} from 'vite'

// C0.18 aliases missed by the frozen v6–8 recognizer. Match only at audit
// time, against the same association and anchor. Never rewrite club IDs.
const aliases={
  ALB:{'KF Bylis B Ballshi':'KF Bylis Ballshi','KF Partizani B Tiranë':'FK Partizani Tirana'},
  AUT:{'LASK Amateure OÖ':'LASK Linz','SCR Altach Juniors':'SCR Altach','Wolfsberger AC Amateure':'Wolfsberger AC'},
  ESP:{'Barcelona Atlètic':'FC Barcelona','Valencia Mestalla':'Valencia CF','Valladolid Promesas':'Real Valladolid CF',
    'Deportivo Aragón':'Real Zaragoza','Burgos Promesas':'Burgos CF','Oviedo Vetusta':'Real Oviedo',
    'Rayo Cantabria':'Real Racing Santander','Las Palmas Atlético':'UD Las Palmas','Atlético Malagueño':'Málaga CF',
    'Elche Ilicitano':'Elche CF','Basconia':'Athletic Club Bilbao'},
  FIN:{'FF Jaro/Akademi':'FF Jaro'},HUN:{'Győri ETO Akadémia':'Győri ETO FC'},
}
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const {Calendar}=await server.ssrLoadModule('/src/engine/club/calendar.ts')
  const {reserveTeam,reserveOwner,reserveLevel}=await server.ssrLoadModule('/src/engine/club/reserveRules.ts')
  const registry={},audit=['start,association,leagues,clubs,B,C,D,youth,feeder_sides,missing_parent,crest_fallback']
  const assets=new Set(await readdir('club-data/c0-18/crests'))
  const allIds=new Set()
  for(const start of ['2026-01-01','2026-07-01']){
    const root='club-data/c0-18/'+start+'/'
    const read=async file=>JSON.parse(await readFile(root+file))
    const packs=await Promise.all((await readdir(root+'core')).filter(f=>f.endsWith('.json')).sort().map(f=>read('core/'+f)))
    const reserve=(await read('reserve.json')).clubs
    const options={domesticPolicy:'selective-v9',domesticVersion:7,eloPolicy:'half-year-v8',reserve}
    const associations=Object.keys((await read('index.json')).associations).sort()
    assert.equal(associations.length,55)
    const input={start,seed:1,packs,settings:{},options,date:start,played:[],edits:{}}
    const cal=new Calendar(input)
    const clubs=Object.values(cal.clubs)
    const current=new Calendar({...input,options:{...options,reservePolicy:'reserves-v1'}})
    const active=new Set()
    for(const c of clubs)if(!cal.feederOrigin.has(c.id))allIds.add(c.id)
    for(const association of associations){
      const leagues=packs.filter(p=>p.tier&&p.competition.startsWith(association+'.'))
      const local=clubs.filter(c=>c.association===association)
      const counts={B:0,C:0,D:0,youth:0}
      let feeders=0,missing=0,inherited=0
      for(const c of local){
        const alias=aliases[association]?.[c.name]
        const academy=c.name==='San Marino Academy U-22'
        if(!alias&&!academy&&!reserveTeam(c,options))continue
        const level=academy?1:c.name==='Basconia'?3:alias?2:reserveLevel(c,options)
        const kind=academy||/\bU-?\d\d\b|Akatemi|Akademi|Akadémia$|Academy|Juniors|^Jong |Futures|NXT| NG$/.test(c.name)?'youth':(['','', 'B','C','D'][level])
        const parent=alias?local.find(p=>p.name===alias)?.id:reserveOwner(cal,c.id)
        const owner=cal.clubs[parent]
        if(alias)assert(owner,c.name)
        if(owner){
          assert.equal(owner.association,association)
          assert(!reserveTeam(owner,options))
          assert.notEqual(c.id,parent)
        }else if(!academy){missing++;console.log(start,c.name,'parent absent')}
        const feeder=cal.feederOrigin.has(c.id)
        if(feeder)feeders++
        else counts[kind]++
        const crest=owner?.profile?.crest
        if(crest)assert(assets.has(parent+'.'+crest),c.name)
        if(!c.profile?.crest&&crest&&!c.profile?.identityReview)inherited++
        const record={name:c.name,association,kind,level,parent:parent??null,...(crest?{crest}:{})}
        if(!process.argv.includes('--write')){
          assert.equal(reserveTeam(c,current.input.options),level>1,c.name)
          assert.equal(reserveLevel(c,current.input.options),level,c.name)
          assert.equal(reserveOwner(current,c.id),parent,c.name)
        }
        if(owner&&!feeder){
          const key=parent+'/'+level
          assert(!active.has(key),c.name)
          active.add(key)
        }
        // The July pack lacks UE Santa Coloma. Its January identity
        // remains known, but there is no parent location in the July field.
        if(registry[c.id]&&!parent&&c.name==='UE Santa Coloma B')continue
        if(registry[c.id])assert.deepEqual(record,registry[c.id],c.name)
        registry[c.id]=record
      }
      audit.push([start,association,leagues.length,local.filter(c=>!cal.feederOrigin.has(c.id)).length,...Object.values(counts),feeders,missing,inherited].join(','))
    }
  }
  console.log(allIds.size,'clubs;',Object.keys(registry).length,'related sides')
  assert.equal(allIds.size,4152)
  for(const [id,{parent,level}] of Object.entries(registry)){
    if(level>1)assert(parent&&allIds.has(parent)&&!registry[parent],id)
  }
  const rows=Object.keys(registry).sort().map(id=>'  '+JSON.stringify(id)+': '+JSON.stringify(registry[id]))
  for(const [path,data] of [['src/engine/club/reserveIdentities.json','{\n'+rows.join(',\n')+'\n}\n'],['R4-AUDIT.csv',audit.join('\n')+'\n']]){
    if(process.argv.includes('--write'))await writeFile(path,data)
    else assert.equal(data,await readFile(path,'utf8'),path+' drift')
  }
}finally{await server.close()}
