import {spawnSync,execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync,renameSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {selectNationalCases} from './releaseSeasonScope.mjs'

const dir=process.argv[2]||'seasons'
const status=process.argv.includes('--status')
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
const commit=git('rev-parse','HEAD')
const sha=file=>createHash('sha256').update(readFileSync(file)).digest('hex')
const inputs=['src','scripts/nationalCalendars.json','scripts/nationalSeasons.mjs','package-lock.json','vite.config.ts']
const fingerprint=()=>git('ls-tree','HEAD',...inputs)
assert(!git('status','--porcelain','--',...inputs),'Commit candidate first')
const source=fingerprint()
const count=Number(process.env.SHARDS||1), shard=Number(process.env.SHARD||0)
assert(Number.isInteger(count)&&Number.isInteger(shard)&&shard>=0&&shard<count)
const cases=JSON.parse(readFileSync(new URL('./nationalCalendars.json',import.meta.url)))
assert.equal(cases.length,170)
const scope=process.argv.find(arg=>arg.startsWith('--scope='))?.slice(8)??'full'
const selected=selectNationalCases(cases,scope,shard,count)
console.log('National audit scope',scope,'shard',shard,'of',count,'scenarios',selected.length)
const temp=join(dir,'.run-'+process.pid)
if(!status)mkdirSync(temp,{recursive:true})
let done=0,fixtures=0,teamOnly=0,failed=0
for(const [name,start] of selected){
 const csv=join(dir,name+'.csv'),record=join(dir,name+'.json')
 let meta
 if(existsSync(record)&&existsSync(csv)){
   const x=JSON.parse(readFileSync(record))
   if(x.seed===20301231&&x.source===source&&x.sha256===sha(csv)&&x.name===name&&x.start===start&&x.end===2030&&x.total>0&&x.short>0&&x.short<x.total)meta=x
 }
 if(!meta&&!status){
   assert.equal(fingerprint(),source)
   assert(!git('status','--porcelain','--',...inputs))
   const t=Date.now()
   console.log('RUN',name,new Date().toISOString())
   const r=spawnSync(process.execPath,['--max-old-space-size=1500','scripts/nationalSeasons.mjs',temp,'^'+name+'$'],{encoding:'utf8',env:{...process.env,SHARDS:'1',SHARD:'0'}})
   writeFileSync(join(dir,name+'.log'),r.stdout+r.stderr)
   try{
     assert.equal(r.status,0,r.signal||r.stderr)
     const rows=r.stdout.split('\n').filter(l=>l.startsWith(name+' ')).map(l=>l.split(' ').slice(1).map(Number))
     assert.equal(rows.length,2031-start)
     rows.forEach(([y],i)=>assert.equal(y,start+i))
     const [end,,total,short,peakKiB]=rows.at(-1)
     assert(r.stdout.includes('PASS '+name+' '+total+' '+short+'\n'))
     assert.equal(total,rows.reduce((s,row)=>s+row[1],0))
     assert.equal(fingerprint(),source)
     assert(!git('status','--porcelain','--',...inputs))
     const file=join(temp,name+'.csv')
     meta={commit,source,seed:20301231,name,start,end,total,short,peakKiB,ms:Date.now()-t,sha256:sha(file)}
     writeFileSync(join(temp,name+'.json'),JSON.stringify(meta)+'\n')
     renameSync(file,csv)
     renameSync(join(temp,name+'.json'),record)
     console.log('PASS',name,total,short,peakKiB,meta.ms)
   }catch(e){console.error('BLOCKED',name,(r.stdout+'\n'+r.stderr).split('\n').find(l=>l.startsWith('BLOCKED'))??e.message.slice(0,500));failed++;continue}
 }
 if(meta){done++;fixtures+=meta.total;teamOnly+=meta.short}
}
console.log({done,required:selected.length,fixtures,teamOnly,failed,commit})
if(done!==selected.length||failed)process.exitCode=1
