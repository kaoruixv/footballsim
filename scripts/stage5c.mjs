import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {readFileSync} from 'node:fs'
const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/'+name+'.ts')
const json=x=>JSON.parse(JSON.stringify(x))
try {
  const [{build,recipes},{plan,importTemplate},{simulate,nextEdition},{stage,path},{randomFor},{snapshot,catalog},world,ctx,clubs]=await Promise.all([
    'workshop/presets','workshop/plan','workshop/simulate','workshop/schema','engine/club/match','workshop/sources',
    'engine/worldBuilder','engine/simulationContext','club/saves'
  ].map(load))
  const random=randomFor(512,'5c'),rand=n=>Math.floor(random()*n)
  const ids=Array.from({length:128},(_,i)=>'n:team'+i)
  const start='2028-02-29'
  const teams=Object.fromEntries(ids.map((id,i)=>[id,{id,name:id,elo:1200+rand(900),association:'A'+i%8}]))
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
  invalid(()=>{},/even field/,preset('phase',15))
  invalid(t=>t.interval=30,/overlaps/,preset('divisions',32))
  invalid(t=>t.swaps.push({upper:'s2',lower:'s1',count:1}),/Circular/,preset('divisions',16))

  const manual=preset('groups',19)
  manual.stages[0].draw='manual'
  assert.deepEqual(plan(manual,teams)[0].draw[0],ids.filter((_,i)=>i<19&&!(i%4)))
  const ranked=preset('cup',7)
  ranked.stages[0].draw='ranked'
  const bracket=plan(ranked,teams)[0].draw
  assert.deepEqual(bracket.find(g=>g.length===1),[ids[0]])
  assert.deepEqual(bracket[0],[ids[1],ids[6]])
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
  const formats=Object.keys(recipes),total=3000
  let games=0,away=0,kicks=0,replays=0,extra=0
  for(let i=0;i<total;i++){
    const key=formats[rand(formats.length)]
    const count=key==='phase'?6+2*rand(16):key==='cup'?2+rand(127):key==='league'?2+rand(25):4+rand(33)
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
  const pack=JSON.parse(readFileSync('public/clubs/c0-5/2026-01-01/core/ENG.1.json'))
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
    const p=JSON.parse(readFileSync('public/clubs/c0-5/2026-01-01/core/'+code+'.json'))
    const timeline=clubs.create('Copy','2026-01-01',[p],{[code]:'detailed'},51)
    const copied=await clubFormat(catalog(national,timeline).packs[0],timeline.start,timeline.date)
    assert.equal(simulate(copied,snapshot(copied,national,timeline)).results.flatMap(x=>x.games).length,expected)
  }
  const july='2026-07-01'
  const read=p=>JSON.parse(readFileSync('public/clubs/c0-5/'+july+'/'+p+'.json'))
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
}finally{await server.close()}
