// Optional argument: a checkout supplying the C4.5 engine. Only the club
// engine is redirected. No source files or caches are written to that checkout.
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {build,createServer,preview} from 'vite'
import {checkCopies} from './stage5cCopyBrowser.mjs'

const external=process.argv.slice(2).find(arg=>!arg.startsWith('--'))
const local=resolve('src/engine/club')
const engineDir=resolve(external??'.','src/engine/club')
const plugins=engineDir===local?[]:[{
  name:'workshop-test-engine',enforce:'pre',
  async resolveId(source,importer){
    if(!importer||!source.startsWith('.'))return
    const path=resolve(dirname(importer),source)
    if(path===local||path.startsWith(local+'/')){
      return this.resolve(engineDir+path.slice(local.length),importer,{skipSelf:true})
    }
    // Keep dependencies outside the engine (including management) local.
    if(importer.startsWith(engineDir+'/')&&!path.startsWith(engineDir+'/')){
      return this.resolve(source,local+importer.slice(engineDir.length),{skipSelf:true})
    }
  }
}]
const start='2026-07-01'
const codes=['GIB.1','LTU.4','LVA.4.central']
const packs=codes.map(code=>JSON.parse(readFileSync('public/clubs/c0-5/'+start+'/core/'+code+'.json')))
const settings=Object.fromEntries(codes.map(code=>[code,'background']))
const clone=x=>JSON.parse(JSON.stringify(x))

const scratch=mkdtempSync(join(tmpdir(),'workshop-compat-'))

async function originalC4(){
  const server=await createServer({configFile:false,cacheDir:join(scratch,'original'),
    server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true},appType:'custom'})
  try{
    const {clubEngine}=await server.ssrLoadModule('/src/engine/club/index.ts')
    return clubEngine
  }finally{await server.close()}
}

async function fixtures(){
  const server=await createServer({configFile:false,cacheDir:join(scratch,'cache'),plugins,
    server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true},appType:'custom'})
  try{
    const load=file=>server.ssrLoadModule('/src/'+file+'.ts')
    const [{engine},saves,{clubFormat},{catalog,snapshot},{plan,importTemplate},{simulate}]=await Promise.all(
      ['club/bridge','club/saves','workshop/copies','workshop/sources','workshop/plan','workshop/simulate'].map(load))
    const c45=engine.version.startsWith('club-c45.')
    if(external)assert(c45,'Expected a C4.5 engine in the supplied checkout')
    const versions=c45?[2,3,4,5].filter(v=>v<=Number(engine.version.split('.')[1])+2):[2]
    const original=external?await originalC4():engine
    const world={nations:{},settings:{}}
    const timelines=[]
    for(const domesticVersion of versions){
      const modern=domesticVersion>=3
      const state=(modern?engine:original).create(packs,45,settings,{domesticVersion})
      if(modern){
        const custom=engine.create(packs,45,settings,{domesticVersion,regulations:{
          'GIB.1/2026-27':{ranking:{points:[2,1,0],order:['won','headWins','gd']}}
        }})
        const overridden={start,date:start,snapshot:{packs,simulation:{version:custom.version,state:custom}}}
        const draft=await clubFormat(catalog(world,overridden).packs[0],overridden)
        assert.deepEqual(draft.points,[2,1,0])
        assert.deepEqual(draft.order,['won','gd'])
        assert(draft.copiedFrom.omissions.includes('head-to-head wins'))
        draft.points[0]=7
        assert.equal(custom.options.regulations['GIB.1/2026-27'].ranking.points[0],2)
      }
      const version=state.version
      assert.equal(version,modern?'club-c45.'+(domesticVersion-2):'club-c4.1')
      const timeline=clone({...saves.create('Source '+domesticVersion,start,packs,settings,45),revision:1,saved:100+domesticVersion,
        snapshot:{packs:state.packs,edits:{},simulation:{version,state}}})
      saves.validate(timeline)
      const before=structuredClone(timeline)
      const {teams,packs:available}=catalog(world,timeline)
      const copy=await clubFormat(available[0],timeline)
      assert.equal(copy.copiedFrom.version,version)
      assert.equal(copy.copiedFrom.omissions.includes('European qualification playoffs and Rock Cup dependencies'),modern)
      assert.equal(copy.teams.length,11)
      assert.deepEqual(copy.stages.slice(1).map(s=>s.carry),modern?['full','full']:['full'])
      const counts=modern?[110,15,10]:[110,15]
      assert.deepEqual(plan(copy,teams).map(s=>s.matches),counts)
      const data=snapshot(copy,world,timeline)
      const season=simulate(copy,data)
      assert.deepEqual(season.results.map(r=>r.games.length),counts)
      const [regular,...pools]=season.results
      assert.deepEqual(season.results.filter(r=>r.champion).map(r=>r.id),['s2'])
      for(const [i,pool] of pools.entries()){
        const expected=regular.tables[0].slice(i?6:0,i?11:6)
        assert.deepEqual(pool.field,expected.map(r=>r.club))
        for(const row of pool.tables[0]){
          const carried=expected.find(x=>x.club===row.club).points
          assert.equal(row.points,carried+3*row.won+row.drawn)
        }
      }
      const restored=importTemplate(JSON.stringify(copy),teams)
      assert.deepEqual(restored,copy)
      assert.deepEqual(simulate(restored,clone(data)),season)
      const {copiedFrom,...plain}=copy
      const clubCopy={code:'GIB.1',season:'2026-27',version,omitted:['calendar']}
      const old={...plain,clubCopy}
      assert.deepEqual(importTemplate(JSON.stringify(old),teams),old)
      for(const invalid of [{version:'future'},{omitted:['unknown']},{omitted:['calendar','calendar']},{snapshot:{}},{code:'__proto__'}]){
        assert.throws(()=>importTemplate(JSON.stringify({...plain,clubCopy:{...clubCopy,...invalid}}),teams))
      }
      const lithuania=await clubFormat(available[1],timeline)
      if(modern){
        assert(lithuania.copiedFrom.omissions.includes('head-to-head wins'))
        assert(lithuania.copiedFrom.omissions.includes('disciplinary tiebreakers'))
        assert.deepEqual(lithuania.order,['headPoints','headGd','headGoals','gd','gf','won'])
      }else assert(lithuania.copiedFrom.omissions.some(s=>s.includes('records only')))
      copy.points[0]=10
      copy.teams.pop()
      assert.deepEqual(timeline,before)
      saves.validate(timeline)
      if(!modern && external){
        const advance={type:'advance',through:'2027-06-29'}
        const resumed=saves.change(clone(timeline),advance)
        saves.validate(resumed)
        assert.deepEqual(clone(resumed.snapshot.simulation.state),clone(original.apply(state,advance)))
        console.log('C4 origin and C4.5 restored states matched through',advance.through)
      }
      timelines.push(timeline)
      console.log(version,counts.join(' + '),'fixtures, full carry, champion, replay, omissions and isolation passed')
    }
    return timelines
  }finally{await server.close()}
}

try{
  const timelines=await fixtures()
  if(!process.argv.includes('--engine-only')){
    const outDir=join(scratch,'private')
    await build({mode:'private',plugins,build:{outDir},logLevel:'error'})
    const server=await preview({mode:'private',build:{outDir},preview:{host:'127.0.0.1',port:8795,strictPort:true}})
    try{await checkCopies('http://127.0.0.1:8795/',timelines)}
    finally{server.httpServer.close()}
  }
}finally{rmSync(scratch,{recursive:true,force:true})}
