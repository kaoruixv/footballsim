// Exercise the first-launch lock with the same deferred data source as production.
// The server render mounts the hook without IndexedDB or browser side effects.
import assert from 'node:assert/strict'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {createServer} from 'vite'
import {fileURLToPath} from 'node:url'

const server=await createServer({configFile:false,esbuild:{jsx:'automatic'},
  server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true},
  plugins:[{name:'launch-test',enforce:'pre',resolveId(id){
    if(id.endsWith('/selectionSource'))return fileURLToPath(new URL('../src/data/selectionSource.browser.ts',import.meta.url))
  }}]})
try{
  const {useTimeline}=await server.ssrLoadModule('/src/save/useTimeline.tsx')
  const {createCustomYearState}=await server.ssrLoadModule('/src/engine/worldBuilder.ts')
  const {selectionRecords}=await server.ssrLoadModule('/src/data/selectionSource.browser.ts')
  let timeline
  function Probe(){
    timeline=useTimeline(()=>{},()=>{},false)
    return null
  }
  assert.throws(selectionRecords,/not loaded/)
  for(const year of [1906,2022,2026]){
    renderToStaticMarkup(createElement(Probe))
    const next=createCustomYearState(year)
    const first=timeline.launch(next)
    assert.equal(await timeline.launch(timeline.state),false)
    assert.equal(await first,true)
    assert(selectionRecords().length>0)
    // Read through the same synchronous state updater used by the next command.
    let active
    timeline.setState(current=>{active=current;return current})
    assert.equal(active?.currentYear,year)
    assert.equal(active===next,true)
    console.log(year,'first launch and duplicate guard passed')
  }
}finally{await server.close()}
