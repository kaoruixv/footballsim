// Read the two actual v1 producers from Git. No integration checkout, network,
// private data release or modifications to the older runtimes are required.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,rmSync,mkdirSync,symlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {createServer} from 'vite'

const scratch=mkdtempSync(join(tmpdir(),'workshop-metadata-'))
const servers=[]
const json=JSON.stringify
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

async function fixture(api,id,count){
  const packs=[JSON.parse(readFileSync('public/clubs/c0-5/'+start+'/core/GIB.1.json','utf8'))]
  const settings={'GIB.1':'background'}
  const state=api.engine.create(packs,45,settings)
  const source={...api.saves.create(id,start,packs,settings,45),revision:1,saved:1,
    snapshot:{packs:state.packs,edits:{},simulation:{version:state.version,state}}}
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

try{
  const legacy=await runtime('b913b2d')
  const integration=await runtime('034aaf8')
  const current=await runtime()
  const old=await fixture(legacy,'Gibraltar 5C',125)
  const c07=await fixture(integration,'Gibraltar C07',135)
  const fresh=await fixture(current,'Gibraltar current',current.engine.version.startsWith('club-c45.')?135:125)
  assert(old.season.template.clubCopy)
  assert(c07.season.template.copiedFrom)
  assert(fresh.season.template.copiedFrom)
  replay(legacy,old.season)
  replay(integration,c07.season)
  replay(current,old.season)
  replay(current,c07.season)
  replay(integration,fresh.season)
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
  if(process.argv.includes('--browser')){
    const {checkMetadata}=await import('./stage5cMetadataBrowser.mjs')
    await checkMetadata([old,c07],integration,replay)
  }
}finally{
  await Promise.all(servers.map(s=>s.close()))
  rmSync(scratch,{recursive:true,force:true})
}
