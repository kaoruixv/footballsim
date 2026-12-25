// Run the real season handler with transferable buffers, without a DOM.
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {createHash} from 'node:crypto'
const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true},appType:'custom'})
const load=n=>server.ssrLoadModule('/src/'+n+'.ts')
try{
  const {startTimeline}=await load('engine/simulationContext')
  const {createCustomYearState}=await load('engine/worldBuilder')
  const {handleSeason}=await load('engine/advance.worker')
  const {validateTimeline}=await load('save/validate')
  let reply
  globalThis.self={postMessage(data,options){
    if(data.progress)return
    reply=structuredClone(data,options)
    for(const buffer of options?.transfer??[])assert.equal(buffer.byteLength,0)
  }}
  const seed=19
  const initial={...startTimeline(()=>createCustomYearState(2026),seed),forward:{start:2026,end:2028,seed,allEnabled:true}}
  const advance=()=>{
    reply=undefined
    handleSeason({advance:true})
    assert.ok(reply?.save,reply?.error)
    const hash=createHash('sha256').update(reply.save.body)
    const parts=[]
    for(const [index,bytes] of reply.save.additions){
      assert.ok(bytes instanceof Uint8Array)
      const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)
      hash.update(String(index)).update(text)
      parts.push(text)
    }
    assert.ok(parts.length)
    return {hash:hash.digest('hex'),parts,body:reply.save.body}
  }
  handleSeason({initial:structuredClone(initial)})
  const checkpoint=advance()
  const uninterrupted=advance()
  const restore=()=>{
    const body=JSON.parse(checkpoint.body)
    handleSeason({initial:{...body,tournaments:[]}})
    for(const text of checkpoint.parts){
      const edition=new TextEncoder().encode(text)
      handleSeason(structuredClone({edition},{transfer:[edition.buffer]}))
      assert.equal(edition.byteLength,0)
    }
  }
  restore()
  handleSeason({edition:new Uint8Array([255])})
  assert.ok(reply.error)
  restore()
  const resumed=advance()
  assert.equal(resumed.hash,uninterrupted.hash)
  validateTimeline({...JSON.parse(resumed.body),tournaments:[...checkpoint.parts,...resumed.parts].map(s=>JSON.parse(s))})
  console.log('Malformed UTF-8 rejected, checkpoint restored, uninterrupted and resumed season match',resumed.hash)
}finally{delete globalThis.self;await server.close()}
