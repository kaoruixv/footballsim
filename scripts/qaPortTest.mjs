// Exercise actual Vite listeners; no free-port scan (which has a race).
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {preview,createServer} from 'vite';
const root=mkdtempSync(join(tmpdir(),'footballsim-qa-ports-'));
const close=[];
try{
  mkdirSync(join(root,'dist'));
  writeFileSync(join(root,'dist','index.html'),'preview-marker');
  writeFileSync(join(root,'index.html'),'<html><body>dev-marker</body></html>');
  const start=async()=>{
    const s=await preview({root,configFile:false,preview:{host:'127.0.0.1',port:0,strictPort:true}});
    close.push(()=>new Promise((resolve,reject)=>s.httpServer.close(e=>e?reject(e):resolve())));
    return s.httpServer.address().port;
  };
  const first=await start(),second=await start();
  assert(first>0&&second>0&&first!==second);
  for(const port of [first,second])assert.equal(await (await fetch('http://127.0.0.1:'+port+'/')).text(),'preview-marker');
  const dev=await createServer({root,configFile:false,server:{host:'127.0.0.1',port:first,strictPort:false,hmr:false,watch:null}});
  close.push(()=>dev.close());
  await dev.listen();
  const actual=dev.httpServer.address().port;
  assert(actual>0&&actual!==first&&actual!==second);
  assert.match(await (await fetch('http://127.0.0.1:'+actual+'/')).text(),/dev-marker/);
  console.log('Two simultaneous previews and occupied-port dev-server fallback passed.');
}finally{
  await Promise.allSettled(close.reverse().map(fn=>fn()));
  rmSync(root,{recursive:true,force:true});
}
