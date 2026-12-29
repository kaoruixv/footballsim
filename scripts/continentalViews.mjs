import {createServer} from 'vite'
import assert from 'node:assert/strict'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,ws:false,hmr:false},appType:'custom'})
try{
 const load=p=>server.ssrLoadModule('/src/'+p)
 const {ClubDatabase}=await load('club/database.ts')
 const {cups}=await load('engine/club/global/catalogue.ts')
 const {Competition}=await load('club/Competition.tsx')
 const {SeasonActions}=await load('club/SeasonActions.tsx')
 const saves=await load('club/saves.ts')
 const api=await load('engine/club/index.ts')
 for(const start of ['2026-01-01','2026-07-01']){
   const db=new ClubDatabase()
   const settings=Object.fromEntries(Object.keys(cups).map(c=>[c,'background']))
   const packs=await db.load(start,settings)
   const initial=await saves.startSimulation(saves.create('Access QA',start,packs,settings,125,saves.currentEloPolicy),db,false)
   const after=saves.change(initial,{type:'advance',through:'2027-06-30'})
   for(const t of [initial,after]){
     saves.validate(t)
     for(const [code,[title]] of Object.entries(cups)){
       // Select the intended competition via the real persisted pin preference.
       // Catalogue ordering is deliberately no longer the default selection.
       const descriptor=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
       let html
       try{
         Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
           getItem:key=>key==='footballsim.club-pins.v1:'+t.id?JSON.stringify([code]):null
         }})
         html=renderToStaticMarkup(createElement(Competition,{timeline:t,db,busy:false}))
       }finally{
         if(descriptor)Object.defineProperty(globalThis,'localStorage',descriptor)
         else delete globalThis.localStorage
       }
       assert(html.includes('aria-label="Linked continental competitions"'))
       assert(html.includes(title.replaceAll("'","&#x27;")+' · '),code)
       const edition=api.current(t.snapshot.simulation.state,code)
       const controls=renderToStaticMarkup(createElement(SeasonActions,{edition}))
       if(t===initial&&code==='CONM.lib')assert(controls.includes('Play competition')&&controls.includes('Play round'))
     }
   }
   db.close()
   console.log('PASS',start,'13 competition views and controls before and after rollover (server render)')
 }
}finally{await server.close()}
