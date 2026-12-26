import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const load=name=>server.ssrLoadModule('/src/engine/club/'+name+'.ts')
  const {apply,create,leaguePhases,qualifiedClubs,clubEngine,leagueRulesFor}=await load('index')
  const {Calendar}=await load('calendar')
  const {standings}=await load('formats')
  const {finishOrder}=await load('progression')
  const {federationPlayoffs}=await load('access')
  const {domesticOrder}=await load('pathways')
  const {phaseDraw,barredPairs}=await load('draw')
  const options={domesticVersion:7,domesticPolicy:'selective-v9',eloPolicy:'half-year-v6',eligibilityPolicy:'final-parent-v1'}
  const stage=(e,name)=>e.fixtures.filter(f=>f.stage===name)
  const rank=e=>e.table.map(r=>r.club)
  const pair=f=>[f.home,f.away]
  const label=y=>y+'-'+String(y+1).slice(-2)
  for(const start of ['2026-01-01','2026-07-01']){
    const jan=start==='2026-01-01'
    const year=jan?2025:2026
    const read=code=>JSON.parse(readFileSync('club-data/c0-18/'+start+'/'+code+'.json'))
    const packs=read('index').competitions.filter(p=>p.tier&&/^(AUT|CZE|SMR|ROU|BUL|NIR|NED|DEN|WAL|MKD|SRB|MDA|SVK|GRE)\.[12]$|^BUL\.3\./.test(p.competition)).map(p=>read('core/'+p.competition))
    const open=field=>create(field,19,Object.fromEntries(field.map(p=>[p.competition,'background'])),options)
    if(jan){
      const {generatedEntries}=await server.ssrLoadModule('/src/club/database.ts')
      const cup=generatedEntries(start).find(p=>p.competition==='CZE.Cup')
      const pyramid=read('index').competitions.filter(p=>p.tier&&p.competition.startsWith('CZE.')).map(p=>read('core/'+p.competition))
      const field=open([...pyramid,{...cup,ties:[],start,releaseReady:false,source:'simulation',rules:{},clubs:{},results:[],estimates:{},details:[]}])
      const projected=apply(field,{type:'advance',through:'2027-06-30'})
      const prior=projected.editions.find(e=>e.competition==='CZE.1'&&e.season==='2025-26')
      const next=projected.editions.find(e=>e.competition==='CZE.Cup'&&e.season==='2026-27')
      const byes=new Set([...qualifiedClubs(projected,2026).map(a=>a.club),rank(prior)[6]])
      const rounds=[...new Set(next.fixtures.map(f=>f.stage))]
      assert.equal(rounds.length,7)
      const third=stage(next,rounds[2]).flatMap(pair)
      assert.equal(third.length,32)
      for(const club of byes){
        assert(!rounds.slice(0,2).flatMap(r=>stage(next,r)).flatMap(pair).includes(club))
        assert(third.includes(club))
      }
    }
    const first=open(packs.filter(p=>p.competition==='AUT.1'))
    const played=apply(first,{type:'completeDomesticSeason',year})
    const aut=played.editions.find(e=>e.competition==='AUT.1')
    const a=rank(aut)
    const semi=stage(aut,'europe-SF')[0]
    const [leg,last]=stage(aut,'europe-final')
    assert.deepEqual(pair(semi),[a[6],a[jan?5:4]])
    assert.deepEqual(pair(leg),[semi.winner,a[jan?4:3]])
    assert.deepEqual(pair(last),pair(leg).reverse())
    const loser=last.winner===last.home?last.away:last.home
    const changed=apply(played,{type:'edit',competition:'AUT.1',season:aut.season,match:last.id,
      score:loser===last.home?{hg:12,ag:0}:{hg:0,ag:12}})
    for(const [s,winner,other] of [[played,last.winner,loser],[changed,loser,last.winner]]){
      const e=s.editions.find(e=>e.competition==='AUT.1')
      assert.equal(e.continentalWinner,winner)
      assert.deepEqual(e.table,aut.table)
      const ids=qualifiedClubs(s,year+1).map(q=>q.club)
      assert.equal(ids.filter(id=>id===winner).length,1)
      assert(!ids.includes(other))
      clubEngine.validate(JSON.parse(JSON.stringify(s)),start,s.settings)
    }

    const initial=open(packs)
    const s=apply(initial,{type:'advance',through:'2029-06-30'})
    const get=(code,y=2026)=>s.editions.find(e=>e.competition===code&&e.season===label(y))
    const cz=get('CZE.1',year),middle=cz.splits[1]
    const sf=stage(cz,'split-2-SF'),final=stage(cz,'split-2-final')
    assert.deepEqual(sf.map(pair).sort(),[[3,0],[0,3],[2,1],[1,2]].map(p=>p.map(i=>middle[i])).sort())
    const winners=middle.filter(id=>sf.some(f=>f.winner===id))
    assert.deepEqual(final.map(pair),[winners.slice().reverse(),winners])
    assert.deepEqual(rank(cz).slice(6,10),[final[1].winner,...winners.filter(id=>id!==final[1].winner),...middle.filter(id=>!winners.includes(id))])
    assert.equal(cz.continentalWinner,undefined)
    const phases=leaguePhases(cz)
    assert.deepEqual(phases.completedRounds[0].groups[0].table,cz.phaseTables.league)
    assert.deepEqual(phases.completedRounds[1].groups[1].fixtures,sf)
    assert.deepEqual(phases.current.groups[0].fixtures,final)
    assert.equal(phases.currentRound,3)
    const smr=get('SMR.1')
    assert.deepEqual(['preliminary','QF','SF','fourth','final'].map(k=>stage(smr,'placement-'+k).length),[2,8,4,1,1])
    assert.equal(rank(smr)[0],smr.phaseTables.league[0].club)
    assert.equal(rank(smr)[1],stage(smr,'placement-final')[0].winner)
    const m=get('MDA.1',year),top=m.splits[0]
    const mutual=standings(top,stage(m,'league').filter(f=>pair(f).every(id=>top.includes(id))))
    for(const row of standings(top,stage(m,'split-1')))
      assert.equal(m.table.find(r=>r.club===row.club).points,row.points+Math.floor(mutual.find(r=>r.club===row.club).points/2))

    const bul=get('BUL.1')
    assert.deepEqual(bul.splits.map(g=>g.length),[4,4,6])
    assert.deepEqual(bul.splits[2].map(id=>stage(bul,'split-3').filter(f=>f.home===id).length),[3,3,3,2,2,2])
    const ties=get('BUL.2').fixtures.filter(f=>f.stage.startsWith('survival-'))
    assert.equal(ties.length,2)
    assert(ties.every(f=>!f.neutral&&rank(bul).includes(f.home)))
    assert.equal(get('BUL.2',2027).table.length,16)
    assert.deepEqual(get('SRB.1').splits.map(g=>g.length),[6,8])
    assert.deepEqual(get('SRB.2').splits.map(g=>g.length),[6,10])
    const serbia=get('SRB.1',2027)
    assert.equal(serbia.table.length,12)
    assert(serbia.table.every(r=>r.played===33))
    assert.equal(stage(serbia,'europe-SF').length,2)
    assert.equal(stage(serbia,'europe-final').length,1)
    assert.equal(stage(get('SRB.2',2027),'survival').length,2)
    assert.equal(get('SRB.2',2028).table.length,14)
    assert.equal(get('MKD.1').table.length,10)
    assert(get('MKD.1').table.every(r=>r.played===36))
    const challenge=stage(get('MKD.2'),'survival')
    assert.equal(challenge.length,1)
    assert(challenge[0].neutral&&challenge[0].directKicks)
    if(!jan){
      // Vary cup and licensing decisions against one simulated classification.
      function bracket(host,cup,excluded=[],lc){
        const source=get(host+'.1'),ids=rank(source)
        const regulations={'UEFA/2027-28':{excluded:excluded.map(i=>ids[i-1])}}
        if(lc)regulations['NIR.1/2026-27']={leagueCupWinner:ids[lc-1]}
        const cal=new Calendar({...initial,date:'2027-06-30',options:{...options,regulations}})
        const e=cal.open(source.competition,source.title,source.season,ids)
        e.complete=true
        e.table=source.table
        e.fixtures.push(...stage(source,'league'))
        const leagues=new Map([[e.competition,e],[host+'.Cup',{complete:true,champion:ids[cup-1],fixtures:[]}]])
        federationPlayoffs(cal,leagues,2026,domesticOrder(start,options,[],2027))
        return key=>stage(e,'europe-'+key).map(f=>pair(f).map(id=>ids.indexOf(id)+1))
      }
      for(const [cup,home,away,bye] of [[1,7,5,4],[4,7,5,3],[7,8,4,3],[9,7,4,3]]){
        const b=bracket('AUT',cup)
        assert.deepEqual(b('SF'),[[home,away]])
        assert.equal(b('final')[1][0],bye)
      }
      assert.deepEqual(bracket('SVK',2)('SF'),[[4,7],[5,6]])
      assert.deepEqual(bracket('SVK',4)('SF'),[])
      assert.deepEqual(bracket('ROU',1,[7])('SF'),[[8,9]])
      assert.equal(bracket('ROU',1,[7,8,9,10])('final').length,0)
      assert.equal(bracket('BUL',5)('final')[0][1],6)
      assert(bracket('NIR',1,[],9)('final')[0].includes(9))
      {
        const cal=new Calendar({...initial,date:'2027-06-30'})
        const ids=rank(get('GRE.2')).filter(id=>!get('GRE.2').clubs[id].name.endsWith(' B')).slice(0,3)
        const e=cal.open('GRE.2','GRE.2',label(2026),ids)
        const rule=leagueRulesFor(start,2026,options)['GRE.2'],unresolved=[]
        e.table=standings(ids,[],{[ids[0]]:3},rule,19,'second',[],[],unresolved)
        assert(finishOrder(cal,e,rule,'2027-05-20',unresolved))
        assert.equal(stage(e,'promotion-decider').length,1)
        assert.equal(e.table[1].club,e.fixtures[0].winner)
      }
      for(const count of [2,3]){
        const cal=new Calendar({...initial,date:'2027-06-30'})
        const ids=rank(get('GRE.2')).slice(0,count)
        const e=cal.open('GRE.2','GRE.2',label(2026),ids)
        const rule=leagueRulesFor(start,2026,options)['GRE.2'],unresolved=[]
        e.table=standings(ids,[],{},rule,19,'test',[],[],unresolved)
        assert(finishOrder(cal,e,rule,'2027-05-20',unresolved))
        assert.equal(stage(e,count===2?'title':'title-pool').length,count===2?1:3)
        assert(e.fixtures.every(f=>f.neutral))
      }
    }
    console.log(start,'playoffs, edit, access, save, placements, standings and transitions passed')
  }

  // Association order from the July selective 731 projection. No real fixtures.
  const hosts='ENG ENG FRA ESP ESP ENG ESP ENG ENG POR ESP ITA POR TUR POR ENG FRA GER BEL GER CRO ITA ESP DEN FRA CZE ITA FRA DEN GRE NOR GER GER ITA SUI CYP'.split(' ')
  const ids=hosts.map((host,i)=>host+i)
  const clubs=Object.fromEntries(ids.map((id,i)=>[id,{association:hosts[i]}]))
  const draw=phaseDraw(ids,clubs,false,731,'UEFA.cl/2029-30',barredPairs)
  assert(draw.adjusted)
  assert.equal(draw.penalty,0)
  for(const round of draw.games)assert.equal(new Set(round.flatMap(p=>[p.home,p.away])).size,36)
  console.log('Concentrated pot draw passed')
}finally{await server.close()}
