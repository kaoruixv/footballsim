// Load the actual v1 producers from local Git history in temporary directories.
// Each Gibraltar fixture uses the database version shipped with its producer.
import release from '../src/club/release.json' with {type:'json'}
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,readdirSync,rmSync,mkdirSync,symlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {createServer} from 'vite'

const scratch=mkdtempSync(join(tmpdir(),'workshop-metadata-'))
const servers=[]
const json=JSON.stringify
const root='public/clubs/'+release.version+'/'
const start='2026-07-01'
const world={nations:{},settings:{}}
async function runtime(ref){
  let root=process.cwd()
  if(ref){
    root=join(scratch,ref)
    mkdirSync(root)
    const archive=root+'.tar'
    execFileSync('git',['archive','--format=tar','--output='+archive,ref,'src','scripts/fixtures'])
    execFileSync('tar',['-xf',archive,'-C',root])
    symlinkSync(resolve('node_modules'),join(root,'node_modules'),'dir')
  }
  const server=await createServer({root,configFile:false,cacheDir:join(scratch,'cache-'+(ref??'current')),
    server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true},appType:'custom'})
  servers.push(server)
  const load=path=>server.ssrLoadModule('/src/'+path+'.ts')
  const [schema,copies,sources,plan,simulation,saves,bridge]=await Promise.all(
    ['workshop/schema','workshop/copies','workshop/sources','workshop/plan','workshop/simulate','club/saves','club/bridge'].map(load))
  return {...schema,...copies,...sources,...plan,...simulation,saves,engine:bridge.engine}
}

async function fixture(api,id,count,database=release.version){
  const path=root+(database===release.version?'':'legacy/'+database+'/')
  const packs=[JSON.parse(readFileSync(path+start+'/core/GIB.1.json','utf8'))]
  const settings={'GIB.1':'background'}
  const state=api.engine.create(packs,45,settings)
  const source={...api.saves.create(id,start,packs,settings,45),revision:1,saved:1,
    snapshot:{packs:state.packs,edits:{},simulation:{version:state.version,state}}}
  assert.equal(source.database,database)
  api.saves.validate(source)
  const before=json(source)
  const pack=api.catalog(world,source).packs[0]
  // C0.7 takes a third date argument.
  const template=await api.clubFormat(pack,source,start)
  template.name=id
  const season=api.simulate(template,api.snapshot(template,world,source))
  assert.equal(season.results.flatMap(r=>r.games).length,count)
  assert.equal(json(source),before)
  return {id,source,season}
}

function replay(api,season){
  const original=json(season)
  const {template,initial}=JSON.parse(original)
  const imported=api.importTemplate(json(template),initial.teams)
  assert.equal(json(imported),json(template))
  const played=api.simulate(imported,initial)
  assert.equal(json(played)===original,true,'Full archived replay mismatch for '+template.name)
  assert.equal(json(season),original)
}

// Compare complete archives in both directions, without regenerating their
// templates from today's rules. A newly copied format may have changed.
async function catalogue(stage,integration,current){
  let count=0
  for(const date of ['2026-01-01','2026-07-01']){
    const dir=root+date+'/core/'
    for(const file of readdirSync(dir).filter(name=>name.endsWith('.json'))){
      const pack=JSON.parse(readFileSync(dir+file))
      const timeline={start:date,date,snapshot:{packs:[pack]}}
      for(const producer of [stage,integration,current]){
        const pool=producer.catalog(world,timeline)
        const template=await producer.clubFormat(pool.packs[0],timeline,date)
        const season=producer.simulate(template,producer.snapshot(template,world,timeline))
        for(const reader of [stage,integration,current])if(reader!==producer)replay(reader,season)
      }
      count++
    }
  }
  assert.equal(count,433)
  console.log(count,'packs imported and fully replayed in every direction between db5fe72, adfef91 and this build.')
}

try{
  const legacy=await runtime('b913b2d')
  const previous=await runtime('034aaf8')
  const stage=await runtime('db5fe72')
  const integration=await runtime('adfef91')
  const current=await runtime()
  const old=await fixture(legacy,'Gibraltar 5C',125,'c0-5')
  const c07=await fixture(previous,'Gibraltar C07',135,'c0-7')
  const patched=await fixture(stage,'Gibraltar patched',125,'c0-5')
  const base=await fixture(integration,'Gibraltar integration',135)
  const fresh=await fixture(current,'Gibraltar current',135)
  assert(old.season.template.clubCopy)
  assert(c07.season.template.copiedFrom)
  assert(fresh.season.template.copiedFrom)
  // The pre-integration reader is a negative control for the original failure.
  assert.throws(()=>integration.importTemplate(json(old.season.template),old.season.initial.teams),/unsupported field/)
  assert.throws(()=>integration.simulate(old.season.template,old.season.initial),/unsupported field/)
  replay(legacy,old.season)
  replay(current,old.season)
  for(const api of [previous,stage,integration,current]){
    for(const {season} of [c07,patched,base,fresh])replay(api,season)
  }
  const action={type:'advance',through:'2027-06-29'}
  const resumed=current.saves.change(structuredClone(old.source),action)
  current.saves.validate(resumed)
  assert.deepEqual(resumed.snapshot.simulation.state,legacy.engine.apply(old.source.snapshot.simulation.state,action))
  const before=json(old)
  const shared=current.sharedTemplate(old.season.template)
  assert.deepEqual(shared.copiedFrom,{name:'GIB.1 · 2026-27',version:'club-c4.1',
    omissions:['official calendar and venue restrictions','regular-season match statistics in split tables (points carry over)']})
  assert(!Object.hasOwn(shared,'clubCopy'))
  replay(integration,{...old.season,template:shared})
  assert.equal(json(old),before)
  const raw=c07.season.template
  assert.equal(json(current.sharedTemplate(raw)),json(raw))
  const custom=structuredClone(raw)
  custom.copiedFrom.omissions.push('Regional exception — A, B & C <unmapped>','Regional exception — A, B & C <unmapped>')
  custom.copiedFrom.version='regional-2026'
  const imported=current.importTemplate(json(custom),c07.season.initial.teams)
  const returned=integration.importTemplate(json(current.sharedTemplate(imported)),c07.season.initial.teams)
  assert.equal(json(returned),json(custom))
  const season=integration.simulate(custom,c07.season.initial)
  replay(current,season)
  assert.deepEqual(season.results,c07.season.results)
  console.log('Both v1 imports, 125/135 fixture archives, complete replay, source isolation and free-text preservation passed.')
  if(process.argv.includes('--catalogue'))await catalogue(stage,integration,current)
  if(process.argv.includes('--browser')){
    const {checkMetadata}=await import('./stage5cMetadataBrowser.mjs')
    await checkMetadata([old,c07],integration,replay)
  }
}finally{
  await Promise.all(servers.map(s=>s.close()))
  rmSync(scratch,{recursive:true,force:true})
}
