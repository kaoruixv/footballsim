import {checkNationalCopies} from './stage5cNational.mjs'
import release from '../src/club/release.json' with {type:'json'}
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {readFileSync,readdirSync} from 'node:fs'
const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/'+name+'.ts')
const json=x=>JSON.parse(JSON.stringify(x))
try {
  const [{build,recipes},{plan,importTemplate},{simulate,nextEdition},{stage,path},{randomFor},{snapshot,catalog,sourceDates},world,ctx,clubs]=await Promise.all([
    'workshop/presets','workshop/plan','workshop/simulate','workshop/schema','engine/club/match','workshop/sources',
    'engine/worldBuilder','engine/simulationContext','club/saves'
  ].map(load))
  const random=randomFor(512,'5c'),rand=n=>Math.floor(random()*n)
  const ids=Array.from({length:128},(_,i)=>'n:team'+i)
  const start='2028-02-29'
  const teams=Object.fromEntries(ids.map((id,i)=>[id,{id,name:id,elo:1200+rand(900),association:'A'+i%8}]))
  // Complete serialized edition digests captured from the original 11d4f1c.
  const legacy={
    groups:'391f1f85804e2ddc8c097cfd614ff00f5d232ca4b4a587d4c717b7ee0f71097d',
    cup:'1c1dc7674c104471041eaa4db4a99b5f0e62056528825c7f1a1a9134b426fb33',
    league:'b3ed558788cbdef809d1b07b7b025452189e0d69f8c2c3038a4637b3e8f9a651',
    phase:'8d6e020ff5ff6ba1df1caa97822517931e7bc1a05737af3820c3b5fa2a4da22b',
    split:'34cc14e6e613bbf1bd58ed6ab0b04ba550a8bddc3b76e00dc1170956ed824c59',
    divisions:'13859ac4aaef8ab94de498ff0a2ad92c7791526fd9a1cc712445affbea39d60c',
    qualifying:'4885999541dab85917f9ad60eae8282aefd6c997574704d000077eff5ecbfbdd'
  }
  const oldIds=Array.from({length:16},(_,i)=>'n:t'+i)
  const oldTeams=Object.fromEntries(oldIds.map((id,i)=>[id,{id,name:id,association:'A'+i%4,elo:1400+i}]))
  for(const [key,digest] of Object.entries(legacy)){
    const t=build(key,oldIds,start)
    for(const stage of t.stages){
      delete stage.reseed
      if(stage.draw==='qualified')stage.draw='seeded'
      stage.offset=-1
    }
    const played=simulate(importTemplate(JSON.stringify(t),oldTeams),{teams:oldTeams,plans:{},forms:{}})
    assert.equal(createHash('sha256').update(JSON.stringify(played)).digest('hex'),digest,key)
  }
  console.log('All seven 11d4f1c edition digests matched.')
  const context={teams,plans:{},forms:{}}
  const preset=(recipe,n)=>build(recipe,ids.slice(0,n),start)
  const restore=t=>importTemplate(JSON.stringify(t),teams)
  const invalid=(change,pattern,base=preset('groups',16))=>{
    const t=json(base)
    change(t)
    assert.throws(()=>restore(t),pattern)
  }
  invalid(t=>t.version=2,/version/)
  invalid(t=>t.teams[1].id=t.teams[0].id,/Duplicate/)
  invalid(t=>t.teams[0].id='constructor',/valid ID/)
  invalid(t=>t.stages[0].paths.push(path('s2')),/Circular/)
  invalid(t=>t.stages[0].paths.push(path('missing')),/missing/)
  invalid(t=>t.stages[0].groups=9,/at least two/)
  invalid(t=>t.stages[1].offset=2,/schedule conflict/)
  invalid(t=>t.stages[1].paths.push(path('s1')),/twice/)
  invalid(t=>t.stages[1].paths[0].take=10,/Too few/)
  invalid(t=>t.stages[0].draw='pots',/pot 1/)
  invalid(t=>{t.stages[0].groups=1;t.stages[0].separate=true},/protected/)
  invalid(t=>t.teams.forEach(e=>e.region='North')|| (t.stages[0].separate=true),/too many/)
  invalid(t=>t.venues=['One'],/venue conflict/)
  invalid(t=>t.teams[0].id='n:unknown',/unavailable/)
  invalid(t=>t.stages[0].paths=[{from:'s2'}],/missing/)
  invalid(t=>t.stages[0].games=1.5,/whole number/)
  invalid(t=>t.stages[0].third=1,/true or false/)
  invalid(t=>t.start='2027-02-29',/Invalid date/)
  invalid(t=>t.points=[1,3,0],/Win points/)
  invalid(t=>t.order=['anything'],/order/)
  invalid(t=>t.teams[0].elo=9000,/unsupported/)
  invalid(t=>t.stages[0].paths.push(JSON.parse('{"__proto__":{"polluted":true}}')),/unsupported/)
  assert.equal({}.polluted,undefined)
  assert.throws(()=>importTemplate(' '.repeat(65537),teams),/64 KiB/)
  assert.throws(()=>importTemplate('{',teams),/valid JSON/)
  invalid(()=>{},/4096/,preset('league',128))
  invalid(t=>t.stages[0].games=3,/odd field/,preset('phase',15))
  invalid(t=>t.interval=30,/overlaps/,preset('divisions',32))
  invalid(t=>t.swaps.push({upper:'s2',lower:'s1',count:1}),/Circular/,preset('divisions',16))

  const raw=JSON.stringify(preset('cup',4))
  for(const key of ['seed','se\\u0065d'])assert.throws(()=>importTemplate('{"'+key+'":25,'+raw.slice(1),teams),/Duplicate JSON/)
  // Both v1 shapes are closed. Preserve display text exactly, including
  // unfamiliar or repeated C0.7 disclosures. It must never supply rules.
  const {sharedTemplate,omissions}=await load('workshop/schema')
  const metadataBase=preset('cup',4)
  const clubCopy={code:'GIB.1',season:'2026-27',version:'club-c4.1',omitted:Object.keys(omissions)}
  const copiedFrom={name:'A'.repeat(120),version:'v'.repeat(32),omissions:Array(16).fill('界'.repeat(400))}
  const oldCopy={...metadataBase,clubCopy}
  const freeText={...metadataBase,copiedFrom}
  assert.deepEqual(sharedTemplate(restore(freeText)),freeText)
  assert.deepEqual(restore(oldCopy),oldCopy)
  assert.deepEqual(sharedTemplate(oldCopy).copiedFrom.omissions,Object.values(omissions))
  assert.deepEqual(sharedTemplate(metadataBase),metadataBase)
  invalid(t=>t.clubCopy=clubCopy,/only one copy/,freeText)
  for(const patch of [{name:''},{name:'a'.repeat(121)},{name:'x\u202ey'},{version:2},{version:'v'.repeat(33)},
    {omissions:[]},{omissions:Array(17).fill('a')},{omissions:['a'.repeat(401)]},{omissions:['a\nb']},
    {omissions:[null]},{omissions:[{id:'calendar'}]},{snapshot:{}},JSON.parse('{"__proto__":{}}')]){
    invalid(t=>t.copiedFrom={...copiedFrom,...patch},/copiedFrom|unsupported/,freeText)
  }
  const nested=JSON.stringify(freeText).replace('"copiedFrom":{','"copiedFrom":{"n\\u0061me":"duplicate",')
  assert.throws(()=>importTemplate(nested,teams),/Duplicate JSON/)
  // A near-limit legacy template can still be read even if expanding all
  // the omission labels would make a new export too large.
  const longIds=Array.from({length:100},(_,i)=>'team'+String(i).padStart(76,'0'))
  const largePool=Object.fromEntries(longIds.map((id,i)=>[id,{...teams[ids[i]],id}]))
  const full={...oldCopy,teams:longIds.map((id,i)=>({id,entry:'z'+(i%10),pot:1,region:''})),
    stages:Array.from({length:10},(_,i)=>({...stage('z'+i,'league'),draw:'manual',positions:[]}))}
  let bytes=Buffer.byteLength(JSON.stringify(full))
  for(const s of full.stages)for(const id of longIds){
    if(bytes>=65400)break
    bytes+=id.length+(s.positions.length?3:2)
    s.positions.push(id)
  }
  const large=JSON.stringify(full)
  const accepted=importTemplate(large,largePool)
  assert.throws(()=>sharedTemplate(accepted),/64 KiB/)
  assert.equal(JSON.stringify(accepted),large)
  invalid(t=>t.stages[0].avoid=[[ids[0],ids[0]]],/different participants/)
  invalid(t=>t.stages[0].positions=[ids[0],ids[0]],/Duplicate/)
  const parallel=preset('divisions',15)
  const same=plan(parallel,teams)
  assert.equal(same[0].start,same[1].start)
  invalid(t=>{t.neutral=true;t.venues=['North','South']},/venue conflict/,parallel)
  const paired=preset('cup',8)
  Object.assign(paired.stages[0],{draw:'manual',positions:[ids[5],ids[2]]})
  assert.deepEqual(plan(paired,teams)[0].draw[0],[ids[5],ids[2]])
  invalid(t=>t.stages[0].avoid=[[ids[5],ids[2]]],/impossible draw/,paired)
  const routes=preset('groups',17)
  routes.stages[1].paths=[1,3].map(group=>({...path('s1',1,2),group}))
  routes.stages.push(stage('s3','cup','Other half',[2,4].map(group=>({...path('s1',1,2),group}))))
  const byGroup=simulate(restore(routes),context)
  for(const [i,result] of byGroup.results.slice(1).entries()){
    assert.deepEqual(result.field,[i,i+2].flatMap(j=>byGroup.results[0].tables[j].slice(0,2).map(r=>r.club)))
  }
  invalid(t=>t.stages[1].paths[0].group=4,/qualifies twice/,routes)
  invalid(t=>delete t.stages[1].paths[0].group,/cross-group/,routes)
  invalid(t=>t.stages[1].paths[0].group=5,/existing source group/,routes)

  const manual=preset('groups',19)
  manual.stages[0].draw='manual'
  assert.deepEqual(plan(manual,teams)[0].draw[0],ids.filter((_,i)=>i<19&&!(i%4)))
  const ranked=preset('cup',7)
  ranked.stages[0].draw='ranked'
  const bracket=plan(ranked,teams)[0].draw
  assert.deepEqual(bracket.find(g=>g.length===1),[ids[0]])
  assert.deepEqual(bracket[0],[ids[1],ids[6]])
  const seeded=simulate(ranked,context)
  const openingWinners=seeded.results[0].games.slice(0,3).map(x=>x.winner)
  const semi=seeded.results[0].games[3]
  assert.equal(semi.home,ids[0])
  const originalName=ranked.name
  ranked.name='Changed after simulation'
  assert.equal(seeded.template.name,originalName)
  assert.equal(semi.away,openingWinners.sort((a,b)=>ids.indexOf(b)-ids.indexOf(a))[0])
  const protectedField=preset('groups',32)
  protectedField.teams.forEach((e,i)=>{e.pot=1+Math.floor(i/8)})
  Object.assign(protectedField.stages[0],{draw:'pots',separate:true})
  for(const group of plan(protectedField,teams)[0].draw){
    assert.equal(new Set(group.map(id=>teams[id].association)).size,4)
    assert.equal(new Set(group.map(id=>protectedField.teams.find(e=>e.id===id).pot)).size,4)
  }
  const uneven=preset('groups',25)
  uneven.stages.push(stage('s3','cup','Consolation',[path('s1',3,3,0,4)]))
  const u=simulate(uneven,context)
  assert.deepEqual(u.results[0].tables.map(rows=>rows.length),[5,4,4,4,4,4])
  assert.equal(u.results[1].field.length,16)
  assert.deepEqual(u.results[2].field,u.results[0].places[2].slice(4))
  assert.equal(new Set([...u.results[1].field,...u.results[2].field]).size,18)
  const split=simulate(preset('split',13),context)
  for(const r of split.results.slice(1))for(const row of r.tables[0]){
    assert.equal(row.adjustment,split.results[0].tables[0].find(p=>p.club===row.club).points)
  }
  const season=simulate(preset('divisions',15),context)
  const next=nextEdition(json(season))
  assert.equal(next.template.start,'2029-02-28')
  assert.equal(season.movements.length,4)
  for(const m of season.movements)assert(next.results.find(r=>r.id===m.to).field.includes(m.id))
  assert.deepEqual(json(next),json(nextEdition(season)))

  const conflict=preset('groups',16)
  conflict.stages[1].draw='pots'
  assert.throws(()=>restore(conflict),/not enough pots/)
  const hosted=preset('cup',16)
  hosted.venues=['East','West']
  hosted.hosts=[ids[0]]
  hosted.stages[0].replay=true
  const hostedGames=simulate(hosted,context).results[0].games
  assert(hostedGames.some(f=>!f.neutral))
  assert.equal(new Set(hostedGames.map(g=>g.ground+g.date)).size,hostedGames.length)
  for(let n=2;n<=128;n++){
    const bracket=simulate(preset('cup',n),context).results[0]
    assert.equal(bracket.games.length,n-1)
    assert.equal(bracket.champion,bracket.games.at(-1).winner)
  }
  const {phaseSchedule,scheduledRounds,fixtureDate}=await load('workshop/calendar')
  for(const recipe of ['league','groups','phase','cup','divisions','split','qualifying']){
    const t=preset(recipe,17)
    const steps=plan(t,teams)
    const season=simulate(t,context)
    for(const step of steps)if(step.draw){
      const matches=season.results.find(r=>r.id===step.stage.id).games
      let i=0
      for(const [r,round] of scheduledRounds(step.stage,step.draw,t.seed).entries()){
        for(const [slot,pair] of round.entries()){
          const game=matches[i++]
          assert.equal(pair.home,game.home)
          assert.equal(pair.away,game.away)
          assert.equal(game.date,fixtureDate(step.start,r,t.interval,slot,t.venues.length))
        }
      }
    }
  }
  let schedules=0
  for(let n=2;n<=128;n++){
    const odd=preset('cup',n)
    odd.stages[0].kind='playoff'
    const r=simulate(odd,context).results[0]
    assert.equal(r.games.length,Math.floor(n/2))
    assert.deepEqual(r.places.flat().sort(),ids.slice(0,n).sort())
    if(n>=3)plan(preset('phase',n),teams)
    for(const games of new Set([1,2,3,4,7,8,n-2,n-1])){
      if(games<1||games>=n||(games*n)%2||n*games>8192)continue
      const rounds=phaseSchedule(ids.slice(0,n),games,823,'phase')
      const pairs=new Set(),counts=new Map(ids.slice(0,n).map(id=>[id,[0,0]]))
      for(const round of rounds){
        const busy=new Set()
        for(const {home,away} of round){
          assert(!busy.has(home)&&!busy.has(away))
          busy.add(home);busy.add(away)
          pairs.add([home,away].sort().join('/'))
          counts.get(home)[0]++
          counts.get(away)[1]++
        }
      }
      assert.equal(pairs.size,n*games/2)
      for(const [home,away] of counts.values()){
        assert.equal(home+away,games)
        assert(Math.abs(home-away)<=1)
      }
      schedules++
    }
  }
  console.log(schedules,'balanced phase schedules and 127 playoff sizes passed')
  const formats=Object.keys(recipes),total=4000
  let games=0,away=0,kicks=0,replays=0,extra=0
  for(let i=0;i<total;i++){
    const key=formats[rand(formats.length)]
    const count=key==='phase'?6+rand(32):key==='cup'?2+rand(127):key==='league'?2+rand(25):4+rand(33)
    const t=preset(key,count)
    t.seed=rand(0xffffffff)
    t.points=[2+rand(4),1,rand(2)-1]
    t.order=rand(2)?['headPoints','headGd','gd','gf']:['gd','won','gf']
    t.rated=!!rand(2)
    t.interval=1+rand(5)
    for(const s of t.stages){
      if(s.kind!=='phase')s.legs=1+rand(2)
      if(s.kind==='groups'||s.kind==='cup'||s.kind==='playoff')s.draw=['manual','seeded','regional','random'][rand(4)]
      if(s.kind==='cup'||s.kind==='playoff'){
        s.awayGoals=s.legs===2&&!!rand(2)
        s.extra=!!rand(2)
        s.penalties=!!rand(2)
        s.replay=s.legs===1&&!!rand(2)
        if(s.kind==='cup')s.third=count>=4&&(key!=='groups'||t.stages[0].groups>=2)&&(key!=='qualifying'||t.stages[0].groups>=3)&&!!rand(2)
      }
    }
    const input=JSON.stringify(t)
    const restored=restore(t)
    assert.deepEqual(restored,t)
    const steps=plan(t,teams)
    const result=simulate(t,context)
    assert.equal(JSON.stringify(t),input)
    const replay=simulate(restored,json(context))
    assert.equal(JSON.stringify(result)===JSON.stringify(replay),true,'seed '+t.seed)
    assert.equal(Object.values(result.final.teams).reduce((v,x)=>v+x.elo,0),Object.values(teams).reduce((v,x)=>v+x.elo,0))
    const dates=new Set()
    for(const [j,r] of result.results.entries()){
      const step=steps[j]
      assert.deepEqual(r.places.flat().sort(),r.field.slice().sort())
      assert(r.games.length>=step.matches&&r.games.length<=step.maximum,JSON.stringify([r.games.length,step]))
      for(const f of r.games){
        games++
        assert(f.date>=step.start&&f.date<=step.end)
        assert(f.score&&f.home!==f.away)
        for(const id of [f.home,f.away]){
          const key=f.date+id
          assert(!dates.has(key))
          dates.add(key)
        }
        if(f.deciding)assert([f.home,f.away].includes(f.winner))
        if(f.score.kicks){assert(step.stage.penalties);kicks++}
        if(f.score.regulation){assert(step.stage.extra);extra++}
        if(f.label.includes('Replay'))replays++
        if(f.decision==='Away goals'){
          const first=r.games.find(g=>g.id===f.firstLeg)
          assert.equal(first.score.ag+f.score.hg,first.score.hg+f.score.ag)
          assert.equal(f.winner,first.score.ag>f.score.ag?f.home:f.away)
          assert(!f.score.kicks&&!f.score.regulation)
          away++
        }
      }
    }
  }
  assert(away&&kicks&&replays&&extra)
  console.log({total,games,away,kicks,replays,extra})
  const national=ctx.startTimeline(()=>world.createCustomYearState(2024),814)
  national.settings.management={enabled:true,teams:{france:{formation:'5-3-2'}}}
  const pack=JSON.parse(readFileSync('public/clubs/'+release.version+'/2026-01-01/core/ENG.1.json'))
  const club=clubs.create('Test','2026-01-01',[pack],{'ENG.1':'detailed'},45)
  const before=JSON.stringify([national,club])
  const pool=catalog(national,club)
  const mixed=build('league',['n:france',...pool.packs[0].ids.slice(0,3)],'2026-01-01')
  const data=snapshot(mixed,national,club)
  const first=simulate(mixed,data)
  const managed=first.results[0].games.filter(g=>g.players)
  assert.equal(managed.length,6)
  assert(managed.every(g=>g.players.sheets['n:france'].formation==='5-3-2'))
  assert.equal(JSON.stringify([national,club]),before)
  assert.deepEqual(json(first),json(simulate(json(mixed),json(data))))
  const {clubFormat,archivedFinals}=await load('workshop/copies')
  const {runFullTournamentInstant}=await load('engine/simulator')
  const historic=world.createCustomYearState(2022)
  const {tournament}=runFullTournamentInstant(2022,'WORLD_CUP',historic.nations,historic.settings,undefined,false,[],'HISTORICAL_DRAW')
  const original=json(tournament)
  const copy=archivedFinals(tournament,catalog(historic).teams)
  assert.equal(copy.teams.length,32)
  copy.name='Copy'
  assert.deepEqual(original,json(tournament))
  assert.equal(simulate(copy,snapshot(copy,historic)).results.flatMap(x=>x.games).length,64)
  for(const [code,expected] of [['UEFA.cl',189],['UEFA.co',153],['ENG.1',380],['AUT.1',192]]){
    const p=JSON.parse(readFileSync('public/clubs/'+release.version+'/2026-01-01/core/'+code+'.json'))
    const timeline=clubs.create('Copy','2026-01-01',[p],{[code]:'detailed'},51)
    const copied=await clubFormat(catalog(national,timeline).packs[0],timeline,timeline.date)
    const results=simulate(copied,snapshot(copied,national,timeline)).results
    assert.equal(results.flatMap(x=>x.games).length,expected)
    if(code.startsWith('UEFA.')){
      const direct=new Set(results[0].places.slice(0,8).flat())
      for(const g of results[2].games)assert.notEqual(direct.has(g.home),direct.has(g.away))
    }
  }
  const julyGibraltarPack=JSON.parse(readFileSync('public/clubs/'+release.version+'/2026-07-01/core/GIB.1.json'))
  const clubEngine=await load('engine/club/index')
  for(const [domesticVersion,counts] of [[undefined,[110]],[1,[110,15]],[2,[110,15]],[3,[110,15,10]],[4,[110,15,10]],[5,[110,15,10]]]){
    const settings={'GIB.1':'detailed'}
    const timeline=clubs.create('Gibraltar',julyGibraltarPack.start,[julyGibraltarPack],settings,51)
    const state=clubEngine.create([julyGibraltarPack],timeline.seed,settings,{domesticVersion})
    timeline.snapshot.simulation={version:state.version,state}
    clubs.validate(timeline)
    const beforeCopy=structuredClone(timeline)
    const pool=catalog(national,timeline)
    const copy=await clubFormat(pool.packs[0],timeline,timeline.date)
    const context=snapshot(copy,national,timeline)
    const restored=importTemplate(JSON.stringify(copy),context.teams)
    const season=simulate(copy,context)
    assert.deepEqual(season.results.map(r=>r.games.length),counts)
    assert.deepEqual(copy.stages.slice(1).map(s=>s.carry),counts.slice(1).map(()=> 'full'))
    const regularPoints=new Map(season.results[0].tables[0].map(row=>[row.club,row.points]))
    for(const split of season.results.slice(1)){
      for(const row of split.tables[0])assert.equal(row.adjustment,regularPoints.get(row.club))
    }
    assert.deepEqual(season.results.filter(r=>r.champion).map(r=>r.id),[counts.length===1?'s1':'s2'])
    assert.equal(copy.copiedFrom.version,state.version)
    assert.equal(copy.copiedFrom.omissions.some(line=>line.includes('Rock Cup dependencies')),(domesticVersion??0)>=3)
    assert.deepEqual(restored.copiedFrom,copy.copiedFrom)
    assert.deepEqual(simulate(restored,context),season)
    assert.deepEqual(timeline,beforeCopy)
  }
  const lithuania=JSON.parse(readFileSync('public/clubs/'+release.version+'/2026-01-01/core/LTU.4.json'))
  const lithuaniaTimeline=clubs.create('Lithuania',lithuania.start,[lithuania],{'LTU.4':'detailed'},51)
  const lithuaniaCopy=await clubFormat(catalog(national,lithuaniaTimeline).packs[0],lithuaniaTimeline,lithuaniaTimeline.date)
  assert(lithuaniaCopy.copiedFrom.omissions.includes('head-to-head wins'))
  assert(lithuaniaCopy.copiedFrom.omissions.includes('disciplinary tiebreakers'))
  assert(!lithuaniaCopy.order.includes('headWins'))
  console.log('Gibraltar C2, C3B, C4 and C4.5 copies, source isolation and Lithuanian omission notices passed.')
  const previewCalendar=sourceDates(national,{snapshot:{packs:[{scheduled:[{date:start,home:'a',away:'b'}]}]}})
  assert(previewCalendar.has(start+'/c:a')&&previewCalendar.has(start+'/c:b'))
  let copiedPacks=0,copyGames=0
  for(const date of ['2026-01-01','2026-07-01']){
    const dir='public/clubs/'+release.version+'/'+date+'/core/'
    for(const file of readdirSync(dir).filter(name=>name.endsWith('.json'))){
      const pack=JSON.parse(readFileSync(dir+file))
      const timeline={start:date,snapshot:{packs:[pack]}}
      const pool=catalog(national,timeline)
      const copy=await clubFormat(pool.packs[0],timeline,date)
      const context=snapshot(copy,national,timeline)
      const results=simulate(importTemplate(JSON.stringify(copy),context.teams),context).results
      assert(results.some(r=>r.champion),file)
      if(pack.competition==='CZE.1'){
        assert.deepEqual(results.map(r=>r.games.length),[240,15,6,15])
        assert.equal(copy.stages[2].legs,2)
      }
      if(['ENG.5','SWE.1'].includes(pack.competition))assert.deepEqual(copy.order,['gd','gf'])
      copiedPacks++
      copyGames+=results.flatMap(r=>r.games).length
    }
  }
  assert.equal(copiedPacks,433)
  assert.equal(copyGames,101491)
  console.log({copiedPacks,copyGames})
  const july='2026-07-01'
  const read=p=>JSON.parse(readFileSync('public/clubs/'+release.version+'/'+july+'/'+p+'.json'))
  const p=read('core/ENG.1'),id=Object.keys(p.clubs)[0]
  const {referencePlayers}=await load('engine/club/players')
  const active=clubs.change(clubs.create('Plan',july,[p],{'ENG.1':'detailed'},51),{type:'begin'})
  const trained=clubs.change(active,{type:'manage',club:id,enabled:true,selection:{roster:referencePlayers(id,read('squad/'+id)),plan:{formation:'3-5-2'}}})
  const test=build('cup',['n:france','c:'+id],july)
  const beforePlay=JSON.stringify(trained)
  const result=simulate(test,snapshot(test,national,trained))
  assert.equal(result.results[0].games[0].players.sheets['c:'+id].formation,'3-5-2')
  assert.equal(JSON.stringify(trained),beforePlay)
  console.log('Archived finals, club copies and managed club snapshot passed.')
  console.log('Mixed field, managed lineup, isolation, save and deterministic replay passed.')
  await checkNationalCopies(load)
}finally{await server.close()}
