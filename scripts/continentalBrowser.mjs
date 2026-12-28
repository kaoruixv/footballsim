// Build a file-local QA page for hosts where loopback preview is unavailable.
// No HTTP server, deployment, IndexedDB saves or external assets required.
import {build} from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import {writeFile} from 'node:fs/promises'
const input='scripts/continentalBrowser.jsx'
const result=await build({configFile:false,plugins:[react(),tailwind()],publicDir:false,base:'./',
  build:{write:false,cssCodeSplit:false,rollupOptions:{input,output:{inlineDynamicImports:true,format:'iife'}}}})
const code=result.output.find(x=>x.type==='chunk').code
const css=result.output.filter(x=>x.fileName.endsWith('.css')).map(x=>x.source).join('\n')
const filename=process.argv[2]??'/tmp/FootballSim-continental.html'
const page=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline';style-src 'unsafe-inline';img-src data:">
<title>FootballSim continental QA</title><style>${css}</style>
<pre style="white-space:pre-wrap" id="report">Starting continental QA…</pre><div id="root"></div>
<script>${code.replace(/<\/script/gi,'<\\/script')}</script>`
const embedded=Buffer.from(page).toString('base64')
await writeFile(filename,`<!doctype html><meta charset=utf-8><title>FootballSim viewport tests</title>
<pre id="results">Running both viewport checks…</pre>
<script>
const markup=new TextDecoder().decode(Uint8Array.from(atob("${embedded}"),c=>c.charCodeAt(0)))
const reports={}
for(const w of [360,1280]){
  const f=document.createElement('iframe')
  f.width=w;f.height=820;f.srcdoc=markup
  document.body.append(f)
}
window.addEventListener('message',e=>{
  if(!Array.from(document.querySelectorAll('iframe')).some(f=>f.contentWindow===e.source))return
  reports[e.data.width]=e.data.text
  document.getElementById('results').textContent=Object.values(reports).join('\\n')
  if(Object.keys(reports).length===2)document.title=(Object.values(reports).some(r=>r.includes('FAIL'))?'FAIL':'PASS')+' · FootballSim viewport tests'
})
</script>`)
console.log(filename)
