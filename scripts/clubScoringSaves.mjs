// Optional first argument is a 1.3.1 worktree for cross-engine continuation checks.
import {createServer} from 'vite'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
const servers=[]
async function open(root){
  const server=await createServer({root:resolve(root),optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
  servers.push(server)
  return name=>server.ssrLoadModule('/src/'+name+'.ts')
}
const copy=x=>JSON.parse(JSON.stringify(x))
const state=t=>t.snapshot.simulation.state
const hash=s=>createHash('sha256').update(JSON.stringify(s)).digest('hex')
try{
  const load=await open('.')
  const saves=await load('club/saves')
  const {clubFormat}=await load('workshop/copies')
  const {decode}=await load('workshop/schema')
  const {currentScoringPolicy,competitionRates,homeEdge}=await load('engine/club/match')
  const {clubMatchReport}=await load('engine/club/report')
  const {current,versionFor}=await load('engine/club/index')
  const {changeCombined}=await load('club/combinedSaves')
  const {projectionJob,projectionReply}=await load('club/projectionJob')
  const old=process.argv[2]?await (await open(process.argv[2]))('club/saves'):undefined
  const settings={'ENG.1':'background','ENG.2':'background'}
  const seed=1404
  const begin={type:'begin',realRosters:{}}
  const advance=(t,through)=>{
    const job=projectionJob(t,{type:'advance',through})
    const input=structuredClone({timeline:job.timeline,action:job.action})
    const changed=saves.change(input.timeline,input.action)
    const reply=projectionReply(changed,input.action)
    assert.equal(state(reply).packs.length,0)
    const restored=job.restore(structuredClone(reply))
    assert.deepEqual(restored,changed)
    return restored
  }
  for(const start of ['2026-01-01','2026-07-01']){
    // Exercise the summer rate and wider score margins in an actual
    // calendar, both with an empty season and with counted results.
    const code='EST.4'
    const summer=JSON.parse(readFileSync('club-data/c0-18/'+start+'/core/'+code+'.json'))
    const reports=[]
    for(const level of ['background','detailed']){
      const preview=saves.create('Summer',start,[summer],{[code]:level},seed,saves.currentEloPolicy)
      const played=advance(saves.change(preview,begin),'2026-09-01')
      const resumed=copy(saves.storageCopy(played))
      saves.validate(resumed)
      const snapshot=state(resumed),edition=current(snapshot,code)
      const games=edition.fixtures.filter(f=>f.source==='simulated')
      assert(games.length>0)
      assert(games.every(g=>!!g.detail===(level==='detailed')))
      assert(!('shareSpread' in snapshot.options))
      assert.equal(competitionRates(snapshot.options,snapshot.packs).get(code).shareSpread,.45)
      reports.push(games.map(g=>[g.id,g.score,clubMatchReport(g,edition,snapshot)]))
    }
    assert.deepEqual(reports[0],reports[1])
    console.log(start,code,reports[0].length,'matched reports')
    const packs=Object.keys(settings).map(code=>JSON.parse(readFileSync('club-data/c0-18/'+start+'/core/'+code+'.json')))
    // Fixed v6 baseline for golden hashes captured before Elo v7.
    const args=['Scoring',start,packs,settings,seed,'half-year-v6']
    const preview=saves.create(...args)
    assert.equal(preview.scoringPolicy,'club-goals-v5')
    const newPreview=copy(preview)
    assert.equal(newPreview.domesticPolicy,'selective-v9')
    const newSave=saves.change(saves.branch(newPreview,'New rules'),begin)
    assert.equal(state(newSave).options.domesticPolicy,'selective-v9')
    saves.validate(copy(newSave))
    // Exercise adjacent half-year predictions and a cold start from a save.
    const multi=advance(newSave,'2028-06-30')
    const midway=copy(saves.storageCopy(advance(newSave,'2027-06-30')))
    saves.validate(midway)
    assert.equal(hash(state(advance(midway,'2028-06-30'))),hash(state(multi)))
    const checked=copy(saves.storageCopy(multi))
    saves.validate(checked)
    const last=state(checked).ratingHistory.at(-1)
    last.matches++
    assert.throws(()=>saves.validate(checked),/Invalid seasonal club Elo history/)
    last.matches--
    const early=state(checked).editions[0].fixtures.find(f=>f.compact)
    assert(early,'Expected old reports to be compacted')
    early.compact.scorers.push({teamId:early.home,name:'Corrupted scorer'})
    assert.throws(()=>saves.validate(checked),/Inconsistent club results or progression/)
    // These previews predate the domestic policy marker.
    delete preview.domesticPolicy
    const v4={...copy(preview),scoringPolicy:'club-goals-v4'}
    const v3={...copy(preview),scoringPolicy:'club-goals-v3'}
    const v2={...copy(preview),scoringPolicy:'club-goals-v2'}
    const v1={...copy(preview),scoringPolicy:'club-goals-v1'}
    const legacy=old?old.create(...args):copy(preview)
    if(!old)delete legacy.scoringPolicy
    assert(!('scoringPolicy' in legacy))
    assert(saves.playableClubSave(legacy))
    const middle=start==='2026-01-01'?'2026-03-31':'2026-10-31'
    const end=start==='2026-01-01'?'2026-06-30':'2026-12-31'
    const editions=[]
    for(const initial of [legacy,v1,v2,v3,v4,preview]){
      const policy=initial.scoringPolicy
      saves.validate(initial)
      const t=saves.change(saves.branch(copy(initial),'New branch'),begin)
      const base=state(t)
      assert.equal(base.options.scoringPolicy,policy)
      assert.equal(base.options.domesticPolicy,policy==='club-goals-v5'?'selective-v4':policy==='club-goals-v4'?'selective-v3':'background-v1')
      assert.equal(homeEdge(base.options),!policy?60:policy===v1.scoringPolicy?40:45)
      assert.equal(base.version.includes(policy??'club-goals-'),!!policy)
      assert.equal(base.version,versionFor(base.options))
      const league={code:'ENG.1',season:packs[0].season,title:packs[0].title,league:true,
        ids:Object.keys(packs[0].clubs).map(id=>'c:'+id)}
      const template=await clubFormat(league,t)
      assert.equal(decode(JSON.stringify(template)).copiedFrom.version,base.version)
      const unknown={...t,snapshot:{...t.snapshot,simulation:{...t.snapshot.simulation,version:base.version+'-unknown'}}}
      await assert.rejects(clubFormat(league,unknown),/rules version is not supported/)
      assert(!('leagueMean' in base.options))
      assert.equal(homeEdge({...base.options,homeAdvantage:0}),0)
      assert.throws(()=>versionFor({...base.options,scoringPolicy:'unknown'}),/scoring policy/)
      const first=advance(t,middle)
      const stored=copy(saves.storageCopy(first))
      saves.validate(stored)
      assert.throws(()=>saves.validate({...stored,scoringPolicy:policy?undefined:currentScoringPolicy}),/scoring policy/)
      assert.throws(()=>saves.validate({...initial,scoringPolicy:'future'}),/scoring policy/)
      const branched=saves.branch(stored,'Resume')
      const finished=advance(branched,end)
      saves.validate(finished)
      assert.equal(hash(state(finished)),hash(state(advance(t,end))))
      assert.equal(finished.scoringPolicy,policy)
      if(!policy){
        // Complete 1.3.1 engine states at the settlement boundary, from 40c4e745.
        assert.equal(hash(state(finished)),start==='2026-01-01'?
          '209de866855a60146c5d84984ee1678e37e3aad2687401c569a8cf21feaf4359':
          '69c3a80adbafb21806867e1ad5e4bc4ef1ee2393236fa90517d384f56fbbec86')
      }
      if(policy===v1.scoringPolicy){
        // Both complete states captured with ce1c3a8c before changing the default.
        assert.deepEqual([hash(state(first)),hash(state(finished))],start==='2026-01-01'?[
          'df1f1fa746d024832942260819ea490c1f85fd8e0d2f155a2867d794f402e0f1',
          'e455b9f3bc6464ee06b358de683ee526c96074c28cd28468b1290cf61fcff179'
        ]:[
          '8a92ce303b33d525cc7a000fed52fbe7ca88f0019674b3afdde028de51a6c8ed',
          '3805437f40d2cedadb5d8d42be08ae4835961d4eb86050cdce0afaec651db7ed'
        ])
        assert.throws(()=>saves.validate({...stored,scoringPolicy:currentScoringPolicy}),/scoring policy/)
      }
      if(policy===v2.scoringPolicy){
        // ac044097, including the first rating settlement after reload.
        assert.deepEqual([hash(state(first)),hash(state(finished))],start==='2026-01-01'?[
          '05d3d013312b4a1343de248112e7425234bf8e293d9ed4bd27377daf4e6106ad',
          'ea00541c99d82b9e4de988ccaf102aa7b1d9a3d52177f09a9e18b606b8d65c16'
        ]:[
          'e76861f39efee8f4a283ffdf8c07da66505f0333326969de4b69226dd8de7952',
          '96c2ab3b0541538e86af5d60c1b7c4c009d3126b45bde164cfc8225b8bfd6711'
        ])
        assert.throws(()=>saves.validate({...stored,scoringPolicy:currentScoringPolicy}),/scoring policy/)
      }
      if(policy===v3.scoringPolicy){
        // 0b580d2e, before the shared Poisson component.
        assert.deepEqual([hash(state(first)),hash(state(finished))],start==='2026-01-01'?[
          'e6c0d19540289861aea109f70cd8e01535f02101e8df91ddfb405ac8b1e921bd',
          'd3f7baf515135a0487d6ecd02b86f2a2f884b5551055c098c1e628ff7b41e38e'
        ]:[
          '0a4a188d8deb44e6837a9a357ea643ec73e61304bc08dbf4eba7a000d94112a4',
          'a3c0bae03ab2bb37426822d8bbcc54f940b199eecbb8b481ebd8137f0285607c'
        ])
        assert.throws(()=>saves.validate({...stored,scoringPolicy:currentScoringPolicy}),/scoring policy/)
      }
      assert(!('homeFavouriteBonus' in base.options))
      assert(!('winterUpperTier' in base.options))
      const e=current(state(first),'ENG.1')
      const game=e.fixtures.find(f=>f.source==='simulated')
      assert(game&&!game.players&&!game.detail)
      const view=clubMatchReport(game,e,state(first))
      const detailed=saves.change(t,{type:'level',competition:'ENG.1',level:'detailed'})
      const withReports=saves.change(detailed,{type:'advance',through:middle})
      const other=current(state(withReports),'ENG.1')
      const report=other.fixtures.find(f=>f.id===game.id)
      assert.deepEqual(report.score,game.score)
      assert.deepEqual(report.detail.xg,[view.stats.homeXg,view.stats.awayXg])
      assert.deepEqual(clubMatchReport(report,other,state(withReports)),view)
      const historical=e.fixtures.filter(f=>f.source==='historical')
      assert.deepEqual(historical,current(base,'ENG.1').fixtures.filter(f=>f.source==='historical'))
      const edit=historical[0]??game
      const fixed=saves.change(first,{type:'edit',competition:'ENG.1',match:edit.id,score:{hg:7,ag:3}})
      saves.validate(copy(fixed))
      const revised=current(state(fixed),'ENG.1')
      assert.deepEqual(revised.fixtures.find(f=>f.id===edit.id).score,{hg:7,ag:3})
      if(historical.length){
        const untouched=revised.fixtures.find(f=>f.id===game.id)
        assert.deepEqual(untouched.score,game.score)
        assert.deepEqual(clubMatchReport(untouched,revised,state(fixed)),view)
      }
      if(policy){
        const rates=competitionRates(base.options,base.packs)
        const recorded=packs[0].results.filter(r=>r.counts)
        const expected=(27.7+recorded.reduce((total,r)=>total+r.hg+r.ag,0))/(10+recorded.length)
        assert.equal(rates.get('ENG.1').leagueMean,expected)
        assert.equal(competitionRates(base.options,base.packs.slice().reverse()).get('ENG.1').leagueMean,expected)
      }else if(old){
        const existing=old.change(old.change(legacy,begin),{type:'advance',through:middle})
        saves.validate(copy(existing))
        assert.equal(hash(state(existing)),hash(state(first)))
        const next=old.change(copy(existing),{type:'advance',through:end})
        assert.equal(hash(state(next)),hash(state(advance(copy(existing),end))))
      }
      const shared=changeCombined(copy(initial),{type:'beginCombined',date:start,reserve:[],realRosters:{}})
      saves.validate(shared)
      assert.equal(state(shared).options.scoringPolicy,policy)
      const sharedGame=changeCombined(shared,{type:'simulate',competition:'ENG.1',match:game.id})
      assert.deepEqual(current(state(sharedGame),'ENG.1').fixtures.find(f=>f.id===game.id).score,game.score)
      saves.validate(copy(sharedGame))
      editions.push(e)
      console.log(start,policy??'legacy',hash(state(first)),hash(state(finished)))
    }
    for(const [i,e] of editions.entries())for(const other of editions.slice(i+1)){
      assert.notDeepEqual(e.fixtures.map(f=>f.score),other.fixtures.map(f=>f.score))
      assert.deepEqual(e.fixtures.filter(f=>f.source==='historical'),other.fixtures.filter(f=>f.source==='historical'))
    }
  }
  console.log('PASS · preview, begin, branch, projection, level, edit, settlement, combined and reload',old?'including 1.3.1 continuation':'')
}finally{for(const server of servers)await server.close()}
