import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,utimesSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {treeHash,reuse} from './qaReceipt.mjs';
const root=mkdtempSync(join(tmpdir(),'footballsim-qa-receipts-'));
try{
  const art=join(root,'dist');mkdirSync(art);
  writeFileSync(join(art,'app.js'),'original');
  const hash=treeHash(art);
  writeFileSync(join(art,'app.js'),'changed!');
  assert.notEqual(treeHash(art),hash);
  writeFileSync(join(art,'app.js'),'original');
  assert.equal(treeHash(art),hash);
  assert.equal(treeHash(join(root,'missing')),null);
  function receipt(name,identity='commit-A',artifact=hash,summary='',time=1){
    const path=join(root,'browser-'+name);mkdirSync(path);
    writeFileSync(join(path,'identity.json'),identity);
    writeFileSync(join(path,'dist.sha256'),artifact+'\n');
    writeFileSync(join(path,'summary.txt'),summary);
    for(const gate of ['build','mobile','combined-full'])writeFileSync(join(path,gate+'.log'),name+' '+gate);
    utimesSync(path,new Date(time*1000),new Date(time*1000));
    return path;
  }
  const first=receipt('first','commit-A',hash,'PASS build\nPASS mobile\nFAIL combined-full\n',1);
  receipt('wrong-commit','commit-B',hash,'PASS combined-full\n',2);
  receipt('wrong-output','commit-A','other','PASS combined-full\n',3);
  const current=receipt('current','commit-A',hash,'',6);
  assert.equal(reuse(current,'build'),first);
  assert.equal(reuse(current,'mobile'),first);
  assert.equal(readFileSync(join(current,'mobile.log'),'utf8'),'first mobile');
  assert.equal(reuse(current,'combined-full'),null);
  const next=receipt('retry','commit-A',hash,'PASS combined-full\nFAIL mobile\n',4);
  assert.equal(reuse(current,'combined-full'),next);
  assert.equal(reuse(current,'mobile'),null,'latest failed attempt must not be masked');
  receipt('interrupted','commit-A',hash,'',5);
  assert.equal(reuse(current,'build'),first,'unfinished run should preserve earlier successful gate');
  assert.throws(()=>reuse(current,'../bad'));
  console.log('QA receipt regression: exact identity, artifact changes, failed/unfinished retry, latest failure precedence and copied logs passed.');
}finally{rmSync(root,{recursive:true,force:true})}
