import {createServer} from 'vite';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';

const html=readFileSync('dist/index.html','utf8');
const files=[...html.matchAll(/(?:src|href)="\.\/([^"]+\.js)"/g)].map(m=>m[1]);
const gzipBytes=files.reduce((sum,file)=>sum+gzipSync(readFileSync('dist/'+file)).length,0);
console.log({files,gzipBytes});
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try {
  const load=name=>server.ssrLoadModule('/src/engine/'+name+'.ts');
  const {createCustomYearState}=await load('worldBuilder');
  const {simulateFriendlyMatch}=await load('simulator');
  const {runCommand,startTimeline}=await load('simulationContext');
  const world=startTimeline(()=>createCustomYearState(2022),91);
  const {nations,settings}=world;
  nations.union={...nations.england,id:'union',constituentIds:['scotland','wales','england','n_ireland']};
  for(const id of ['england','union']){
    const times=[];
    let checksum;
    for(let i=0;i<6;i++){
      const matches=[];
      const start=performance.now();
      runCommand(world,()=>{
        for(let j=0;j<500;j++) matches.push(simulateFriendlyMatch(id,'brazil',nations,2022,settings));
        return world;
      });
      if(i)times.push(Math.round(performance.now()-start));
      const next=createHash('sha256').update(JSON.stringify(matches)).digest('hex');
      if(checksum && next!==checksum) throw Error('Fixture results changed between samples');
      checksum=next;
    }
    console.log({id,medianMs:times.sort((a,b)=>a-b)[2],times,checksum});
  }
} finally {await server.close()}
