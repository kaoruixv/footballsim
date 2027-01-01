import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
execFileSync('python3',['research/geography/build_east.py','--check'],{stdio:'inherit'})
execFileSync('python3',['research/geography/uefa_coverage.py','--check'],{stdio:'inherit'})
execFileSync('python3',['research/geography/build_localities.py','--check'],{stdio:'inherit'})
execFileSync('python3',['research/geography/build_rivalries.py','--check'],{stdio:'inherit'})
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const load=name=>server.ssrLoadModule('/src/engine/club/'+name+'.ts')
  const {apply,create,versionFor}=await load('index')
  const {Calendar}=await load('calendar')
  const {allocate,germanRegion,areasByCode,splitOberliga,redraw,territory,territorialRedraw,recycleTurkeyRegions}=await load('geography')
  const {reserveTeam}=await load('reserveRules')
  const options={domesticVersion:7,domesticPolicy:'selective-v9',eloPolicy:'half-year-v8',
    eligibilityPolicy:'final-parent-v1',reservePolicy:'reserves-v2',geographyPolicy:'geography-v1'}
  const noReserve=()=>false
  assert.equal(allocate(['a','b'],[1,1],(id,i)=>i?(id==='a'?1:100):0,noReserve,2).get('a'),1)
  assert.equal(allocate(['a','b'],[1,1],(_,i)=>i?Infinity:0,noReserve,2),undefined)
  assert.equal(allocate(['a','b'],[2],()=>0,()=>true,1),undefined)
  const cal={input:{options:{geographyPolicy:'geography-v1',regions:{a:'ENG.6.national-league-south'}},settings:{}},clubs:{},feederOrigin:new Map(),regulation:()=>undefined}
  const pools=Array.from({length:14},()=>[])
  pools[10]=['a','b','c','d']
  pools[11]=['e','f']
  pools[12]=['g']
  for(const [i,p] of pools.entries())for(const id of p)cal.feederOrigin.set(id,i)
  splitOberliga(cal,pools)
  assert.deepEqual(pools.map(a=>a.length).slice(10),[3,3,1,0])
  assert.equal(germanRegion(cal,'d'),'GER.4.nordost')
  const divisions=['north','south'].map(x=>'ENG.6.national-league-'+x)
  const fake=new Map(divisions.map((code,i)=>[code,{competition:code,complete:true,table:[{club:'ab'[i]}],movements:[]}]))
  const fields=new Map(divisions.map((code,i)=>[code,['ab'[i]]]))
  fake.get(divisions[0]).complete=false
  redraw(cal,fake,fields,2026)
  assert.deepEqual(fields.get(divisions[0]),['a'])
  fake.get(divisions[0]).complete=true
  redraw(cal,fake,fields,2026)
  assert.deepEqual(fields.get(divisions[1]),['a'])
  // Carlisle and Truro should switch a deliberately reversed allocation.
  const english=JSON.parse(readFileSync('club-data/c0-18/2026-01-01/core/ENG.5.json')).clubs
  const [north,south]=['Carlisle United FC','Truro City'].map(name=>Object.values(english).find(c=>c.name===name).id)
  const reversed=new Map([[divisions[0],[south]],[divisions[1],[north]]])
  const input=structuredClone(reversed)
  cal.input.options={}
  redraw(cal,fake,reversed,2026)
  assert.deepEqual(reversed,input)
  cal.input.options.geographyPolicy='geography-v1'
  redraw(cal,fake,reversed,2026)
  assert.deepEqual(reversed.get(divisions[0]),[north])
  assert.deepEqual(reversed.get(divisions[1]),[south])
  // Geography v2 respects legal territory rather than an available vacancy.
  const munich='8f2b05acf5a18a0cc8d3'
  const german=['nord','west','sudwest','nordost','bayern'].map(z=>'GER.4.'+z)
  const upper={competition:'GER.3',complete:true,clubs:{[munich]:{}},movements:[{club:munich,kind:'relegation',target:german[0]}]}
  const groups=new Map(german.map(c=>[c,{competition:c,complete:true,clubs:{},movements:[]}]))
  groups.set('GER.3',upper)
  const germanFields=new Map(german.map(c=>[c,c===german[0]?[munich]:[]]))
  cal.input.options.geographyPolicy='geography-v2'
  assert.equal(territory(cal,munich,'GER.4',2026),german[4])
  territorialRedraw(cal,groups,germanFields,2026)
  assert.deepEqual(germanFields.get(german[4]),[munich])
  assert.deepEqual(germanFields.get(german[0]),[])
  assert.equal(upper.movements[0].target,german[4])
  assert.equal(territory(cal,munich,'GER.4',2028),undefined)
  // Exact-ID registered locality references distinguish the four FSS regions.
  const srb=['beograd','istok','vojvodina','zapad'].map(z=>'SRB.3.srpska-liga-'+z)
  const serbian=['e795571cd7529da64387','f106499849ce5129eb20','c24d55dc014ed52e265d','2ba36de2c352ca65ccbf']
  for(const [i,id] of serbian.entries())assert.equal(territory(cal,id,'SRB.3',2026),srb[i])
  const srbGroups=new Map(srb.map((code,i)=>[code,{competition:code,complete:true,clubs:{},movements:[]}]))
  const srbUpper={competition:'SRB.2',complete:true,clubs:{},movements:serbian.map((club,i)=>({club,kind:'relegation',target:srb[(i+1)%4]}))}
  srbGroups.set('SRB.2',srbUpper)
  const wrong=new Map(srb.map((code,i)=>[code,[serbian[(i+3)%4]]]))
  territorialRedraw(cal,srbGroups,wrong,2026)
  for(const [i,code] of srb.entries()){
    assert.deepEqual(wrong.get(code),[serbian[i]])
    assert.equal(srbUpper.movements[i].target,code)
  }

  // A geographically distant east/west relegation must not inherit an
  // arbitrary promoted club's vacated Turkish regional feeder slot.
  const west=['e11cd6419a1e37ff7b54','3135921fd4968c0b2be4'],east=['64523ba4fb1addc296ca','82321d81e2b02f68394c']
  const incomingWest='2b7fb8b09ee6583a2374',incomingEast='a73c5c2f4fc143e9f2a6'
  const turkish=[west.slice(),east.slice()]
  assert(recycleTurkeyRegions(cal,turkish,[west[0],east[0]],[incomingEast,incomingWest]))
  assert.deepEqual(turkish,[[west[1],incomingWest],[east[1],incomingEast]])
  const evidence=JSON.parse(readFileSync('src/engine/club/eastGeographyData.json'))
  cal.input.start='2026-01-01'
  const slovenian=evidence.fixedRegions[cal.input.start]['SVN.3']
  const eastClub=Object.keys(slovenian).find(id=>slovenian[id]==='SVN.3.vzhod')
  const westClub=Object.keys(slovenian).find(id=>slovenian[id]==='SVN.3.zahod')
  assert.equal(territory(cal,eastClub,'SVN.3',2026),'SVN.3.vzhod')
  assert.equal(territory(cal,westClub,'SVN.3',2026),'SVN.3.zahod')
  const svnFields=new Map([['SVN.3.vzhod',[westClub]],['SVN.3.zahod',[eastClub]]])
  const svnGroups=new Map([...svnFields].map(([code])=>[code,{competition:code,complete:true,clubs:{},movements:[]}]))
  svnGroups.set('SVN.2',{competition:'SVN.2',complete:true,clubs:{},movements:[]})
  territorialRedraw(cal,svnGroups,svnFields,2026)
  assert.deepEqual(svnFields.get('SVN.3.vzhod'),[eastClub])
  assert.deepEqual(svnFields.get('SVN.3.zahod'),[westClub])
  const json=f=>JSON.parse(readFileSync(f))
  const areas=json('src/engine/club/areaByClub.json')
  const restoredItalian=json('src/engine/club/depthWestItalyAustria.json')['2026-07-01']
  const locationEvidence=json('research/depth161-italy-geography.json')
  assert.equal(locationEvidence.length,43)
  for(const r of locationEvidence)assert(areasByCode[areas[r.id]]&&areas[r.id]===r.area&&r.source,r.name)
  for(const field of Object.values(restoredItalian))for(const c of field.clubs)assert(areasByCode[areas[c.id]],c.name)
  const points=json('src/engine/club/groundPoints.json')
  for(const [id,point] of Object.entries(points)){
    const c=json('club-data/profiles/records/'+id.slice(0,2)+'.json')[id]
    const venues=json('club-data/profiles/verified-grounds.json').venues
    assert([...c.providerGrounds??[],...(c.grounds??[]).map(link=>venues[link.venue])]
      .some(g=>g.coordinates?.join()===point.join()))
  }
  for(const start of ['2026-01-01','2026-07-01'])for(const host of ['GER','ITA','ENG']){
    const read=name=>json('club-data/c0-18/'+start+'/'+name+'.json')
    const packs=read('index').competitions.filter(p=>p.tier&&p.competition.startsWith(host+'.')).map(p=>read('core/'+p.competition))
    for(const p of packs)for(const id of Object.keys(p.clubs))assert(areasByCode[areas[id]],id)
    const settings=Object.fromEntries(packs.map(p=>[p.competition,'background']))
    const legacy=create(packs,19,settings,{...options,geographyPolicy:undefined})
    assert(!legacy.version.includes('geography-v1'))
    assert.throws(()=>versionFor({...options,geographyPolicy:'unknown'}))
    for(const seed of [19,731]){
      const initial=create(packs,seed,settings,options)
      const cal=new Calendar(initial)
      const through='2031-07-01'
      const run=s=>apply(s,{type:'advance',through})
      const result=run(initial)
      if(host==='GER'&&seed===19){
        const first=packs.find(p=>p.competition==='GER.4.nord').season
        const admissions=s=>s.editions.filter(e=>e.season===first&&e.competition.startsWith('GER.4.')).flatMap(e=>e.feederDecision?.admitted??[])
        const denied=admissions(result)[0]
        assert(denied)
        const regulated=create(packs,seed,settings,{...options,regulations:{['GER.5/'+first]:{excluded:[denied]}}})
        const replacement=admissions(apply(regulated,{type:'advance',through:(parseInt(first)+1)+'-07-01'}))
        assert(replacement.length&&!replacement.includes(denied))
      }
      const season=y=>result.editions.filter(e=>parseInt(e.season)===y&&e.table)
      const first=parseInt(packs[0].season)
      let changes=0,moves=0
      for(let y=first;y<=2030;y++){
        const groups=season(y)
        assert(groups.length,host+' '+y)
        const ids=groups.flatMap(e=>e.table.map(r=>r.club))
        assert.equal(new Set(ids).size,ids.length)
        for(const e of groups){
          const code=e.competition
          if(code.startsWith('ENG.')||code.startsWith('ITA.')){
            const p=packs.find(p=>p.competition===code)
            assert(e.table.length<=Object.keys(p.clubs).length,code+' capacity '+y)
          }
          if(y===first)assert.deepEqual(e.table.map(r=>r.club).sort(),Object.keys(packs.find(p=>p.competition===code).clubs).sort())
          assert(!e.warnings.some(w=>w.includes('draw infeasible')),code+' '+y)
          if(code.startsWith('GER.4.')){
            if(y<2028)assert.equal(e.table.length,Object.keys(packs.find(p=>p.competition===code).clubs).length)
            if(y>=2028){
              assert.equal(e.table.length,20)
              assert(e.table.filter(r=>reserveTeam(cal.clubs[r.club],options)).length<=7)
            }else for(const {club} of e.table)assert.equal(germanRegion(cal,club),code,cal.clubs[club].name+' '+y)
          }
          if(code.startsWith('ITA.3.'))assert(e.table.filter(r=>reserveTeam(cal.clubs[r.club],options)).length<=1)
          if(y===2030)continue
          const next=season(y+1)
          const field=c=>next.find(g=>g.competition===c)?.table
          for(const m of e.movements){
            if(!field(m.target)||m.kind==='qualification')continue
            assert(field(m.target).some(r=>r.club===m.club),[code,y,m.target,m.club].join(' '))
            moves++
          }
          for(const id of e.feederDecision?.admitted??[])assert(field(code)?.some(r=>r.club===id))
          for(const r of e.table)if(!field(code)?.some(n=>n.club===r.club)&&next.some(g=>g.competition.split('.')[1]===code.split('.')[1]&&g.table.some(n=>n.club===r.club)))changes++
        }
      }
      assert(moves>0)
      const digest=s=>s.editions.map(e=>[e.competition,e.season,e.table?.map(r=>r.club),e.movements])
      if(seed===19)assert.deepEqual(digest(run(JSON.parse(JSON.stringify(initial)))),digest(result))
      console.log(start,host,seed,moves,'movements',changes,'lateral changes')
    }
  }
  // Real v2 leagues retain known territories through several season rolls.
  // Unknown upper-tier affiliations remain explicit provisional warnings.
  for(const start of ['2026-01-01','2026-07-01'])for(const host of ['GER','SVN']){
    const read=name=>json('club-data/c0-18/'+start+'/'+name+'.json')
    const packs=read('index').competitions.filter(p=>p.tier&&p.competition.startsWith(host+'.')).map(p=>read('core/'+p.competition))
    const settings=Object.fromEntries(packs.map(p=>[p.competition,'background']))
    const initial=create(packs,19,settings,{...options,geographyPolicy:'geography-v2'})
    const result=apply(initial,{type:'advance',through:'2028-07-01'})
    const cal=new Calendar(initial)
    for(const e of result.editions.filter(e=>e.complete&&e.table&&e.competition.startsWith(host==='GER'?'GER.4.':'SVN.3.'))){
      const year=parseInt(e.season)
      if(host==='GER'&&year>=2028)continue
      for(const {club:id} of e.table){
        const known=territory(cal,id,host==='GER'?'GER.4':'SVN.3',year)
        if(known)assert.equal(e.competition,known,cal.clubs[id]?.name)
      }
      for(const m of e.movements.filter(m=>m.kind==='promotion'||m.kind==='relegation')){
        const next=result.editions.find(n=>n.competition===m.target&&parseInt(n.season)===year+1)
        if(next?.table)assert(next.table.some(r=>r.club===m.club),m.club+' '+m.target)
      }
    }
    console.log(start,host,'PASS geography-v2 territorial rollover')
  }
}finally{await server.close()}
