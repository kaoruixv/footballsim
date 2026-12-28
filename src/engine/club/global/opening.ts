import regionalData from './regional.json'
import oceanData from './oceania.json'
import northData from './north.json'
import southData from './south.json'
import candidates from './january.json'
import type {JanuaryPools} from './january'
import data from './opening.json'
import type {Club,Start} from '../types'
import type {Cup,Opening,RecordGame} from './catalogue'

const sections:Record<Cup,string[]>={
 'AFC.elite':['elite','ek'],'AFC.two':['ag','ak'],'AFC.challenge':['hg','hk'],
 'CAF.cl':['cl','ck'],'CAF.cc':['conf','fk'],'CCAF.cc':['nc'],
 'CONM.lib':['lk','lg'],'CONM.sud':['sk','sg'],'CONM.rec':['rec'],
 'OFC.pro':['pro'],'OFC.cl':[],'CCAF.central':[],'CCAF.caribbean':[]
}
export function opening(code:Cup,start:Start,clubs:Record<string,Club>):Opening{
 const july=start==='2026-07-01'
 const next=!july?undefined:code==='AFC.elite'?data.elite27:code==='AFC.two'?data.two27:code==='AFC.challenge'?data.challenge27:undefined
 const published:Partial<Record<Cup,string[]>>={
   'CONM.lib':data.libDraw,'CCAF.central':data.ca,'CCAF.caribbean':[...data.cb,...data.sh],'OFC.cl':data.of
 }
 const field=code==='CONM.sud'?[...data.direct,...(july?data.sudDraw:[])]:july?published[code]??[]:[]
 const january:JanuaryPools={pools:{},fixed:{}}
 if(!july||code==='CCAF.central'||code==='CCAF.caribbean'){
   if(code==='OFC.cl')field.push(...candidates.pools.ofc)
   const hosts=code==='CCAF.central'?['CRC','GUA','HON','SLV','PAN','NCA','BLZ']:
     code==='CCAF.caribbean'?['JAM','TRI','HAI','SUR','DOM','CUW','shield']:[]
   for(const host of hosts){
     january.pools[host]=(candidates.pools as Record<string,string[]>)[host]
     const fixed=(candidates.fixed as Record<string,string[]>)[host]
     if(fixed)january.fixed[host]=fixed
   }
 }
 const games:Opening['games']={}
 for(const key of sections[code]){
   const rows=(data as unknown as Record<string,RecordGame[]>)[key]
   // Retain only pairings established at the anchor. Later scores, participants
   // and knockout outcomes must not enter the serialized January snapshot.
   games[key]=rows.flatMap<RecordGame>((row,i)=>{
     const [date,h,a]=row
     if(date<start)return [row]
     if(key==='pro'&&i<56){
       // Undo the January and February weather postponements at the January anchor.
       const original:Record<number,string>={31:'01-21',32:'01-20',33:'01-21',54:'02-24',55:'02-24'}
       return [[original[i]?'2026-'+original[i]:date,h,a]]
     }
     if(['elite','cl','conf','sk','rec'].includes(key)||key==='nc'&&i<22||key==='ak'&&i<16||key==='lk'&&i<6)
       return [[date,h,a]]
     return []
   })
 }
 if(games.pro)games.pro.sort((a,b)=>a[0].localeCompare(b[0]))
 const qualifying=code==='OFC.cl'?[
   ['01-31',0,3,1,1],['01-31',1,2,3,0],['02-03',3,2,2,2],['02-03',1,0,1,1],['02-06',2,0,3,5],['02-06',3,1,0,3]
 ].map<RecordGame>(([md,h,a,hg,ag])=>{
   const row:RecordGame=['2026-'+md,data.qual[+h],data.qual[+a]]
   if(july){row[3]=+hg;row[4]=+ag}
   return row
 }):undefined
 if(qualifying&&july)games.ofc=[
   [10,2,3],[10,1,0],[13,3,0],[13,1,2],[16,0,2],[16,3,1],
   [9,5,7],[9,6,4],[12,4,7],[12,5,6],[15,7,6],[15,4,5]
 ].map(([d,h,a])=>['2026-08-'+String(d).padStart(2,'0'),data.of[h],data.of[a]])
 const south=code==='CONM.lib'||code==='CONM.sud'?{pools:southData.pools,ranking:southData.ranking}:undefined
 const {clubs:northClubs,...inputs}=northData[start]
 const north=code==='CCAF.cc'?inputs:undefined
 const ocean=code==='OFC.cl'?oceanData[start].pools:undefined
 const region=code.startsWith('AFC.')?'AFC':code.startsWith('CAF.')?'CAF':undefined
 const registration=region&&regionalData.fields[start][region]
 const regional=registration?{coefficientPolicy:'rolling-v1' as const,pools:registration.pools,nominationPools:registration.nominationPools,
   ...region==='CAF'?{admissions:regionalData.admissions,caf:regionalData.caf,rank:regionalData.rank}:{licences:regionalData.licences,allocation:regionalData.allocation,shape:regionalData.shape}}:undefined
 const ids=new Set([
   ...Object.keys(registration?.clubs??{}),
   ...Object.values(ocean??{}).flat(),...(north?Object.keys(northClubs):[]),
   ...Object.values(south?.pools??{}).flat(),...Object.values(january.pools).flat(),
   ...(qualifying?data.qual:[]),...(next??[]),...field,
   ...Object.values(games).flat().flatMap(r=>r.slice(1,3) as string[])
 ])
 const sources:Record<string,string[]>[]=[data.additions,candidates.clubs,southData.clubs,northClubs,oceanData[start].clubs,registration?.clubs??{}]
 for(const id of ids)if(!clubs[id]){
   const [association,name]=sources.find(s=>Object.hasOwn(s,id))![id]
   clubs[id]={id,name,association,elo:null,estimate:1450,globalRating:{status:'estimated',model:'participation-prior-v1',confidence:'low',asOf:start,sourceIds:['continental/'+code]}}
 }
 return {field,games,calendar:2027,pathways:2,rollover:true,...(code==='CCAF.central'?{centralPerformance:'finalists-v1' as const}:{}),...(regional?{regional}:{}),
   ...(code==='OFC.pro'?{professional:'ofc-licensing-2027' as const}:{}),...(ocean?{ocean}:{}),...(north?{north}:{}),...(south?{south}:{}),...(Object.keys(january.pools).length?july?{regionalPools:january}:{january}:{}),...(qualifying?{qualifying}:{}),...(next?{next}:{})}
}
