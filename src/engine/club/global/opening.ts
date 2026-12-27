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
 const ids=new Set([...(qualifying?data.qual:[]),...(next??[]),...field,...Object.values(games).flat().flatMap(r=>r.slice(1,3) as string[])])
 for(const id of ids)if(!clubs[id]){
   const [association,name]=(data.additions as Record<string,string[]>)[id]
   clubs[id]={id,name,association,elo:null,estimate:1450,globalRating:{status:'estimated',model:'participation-prior-v1',confidence:'low',asOf:start,sourceIds:['continental/'+code]}}
 }
 return {field,games,...(qualifying?{qualifying}:{}),...(next?{next}:{})}
}
