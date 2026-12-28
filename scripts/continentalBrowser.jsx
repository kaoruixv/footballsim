import React from 'react'
import {createRoot} from 'react-dom/client'
import {flushSync} from 'react-dom'
import '../src/index.css'
import {Competition} from '../src/club/Competition'
import {ClubDatabase} from '../src/club/database'
import * as saves from '../src/club/saves'
import {cups} from '../src/engine/club/global/catalogue'
const report=document.querySelector('#report')
const node=document.querySelector('#root')
const root=createRoot(node)
const check=(v,msg)=>{if(!v)throw Error(msg)}
const button=text=>[...node.querySelectorAll('button')].find(b=>b.textContent===text)
const errors=[]
window.addEventListener('error',e=>errors.push(e.message))
async function test(start,width){
  const db=new ClubDatabase()
  const settings=Object.fromEntries(Object.keys(cups).map(c=>[c,'background']))
  const packs=await db.load(start,settings)
  let t=await saves.startSimulation(saves.create('Browser QA',start,packs,settings,125,saves.currentEloPolicy),db,false)
  node.style.width=width+'px'
  const act=action=>{t=saves.change(t,action);render()}
  const render=()=>root.render(<Competition key={start+width} db={db} timeline={t} act={act} busy={false}/>)
  flushSync(render)
  const select=node.querySelector('select[aria-label="Competition"]')
  check(select&&select.options.length===13,'Missing competition selector')
  for(const code of Object.keys(cups)){
    flushSync(()=>{select.value=code;select.dispatchEvent(new Event('change',{bubbles:true}))})
    check(node.querySelector('h2')?.textContent.includes(cups[code][0]),'Heading '+code)
    check(node.querySelector('nav[aria-label="Linked continental competitions"]'),'Linked cups '+code)
    flushSync(()=>button('Matches').click())
    check(button('Table'),'View tabs '+code)
    if(code==='CONM.lib'){
      for(const text of ['Play round','Play competition']){
        check(button(text),text)
        flushSync(()=>button(text).click())
      }
      const state=t.snapshot.simulation.state
      check(state.date===start&&state.editions.find(e=>e.competition===code).complete,'Independent simulation')
    }
  }
  flushSync(()=>act({type:'advance',through:'2027-06-30'}))
  saves.validate(t)
  check(!errors.length,errors.join(','))
  check(node.scrollWidth<=width+1,'Overflow '+node.scrollWidth+' '+[...node.querySelectorAll('*')].filter(el=>el.getBoundingClientRect().right>width+1).slice(0,3).map(el=>el.className))
  report.textContent+='\nPASS '+start+' '+width+'px · 13 views, independent play, rollover and save validation'
  db.close()
}
async function main(){
  report.textContent='FootballSim · continental browser QA'
  for(const width of [innerWidth])for(const start of ['2026-01-01','2026-07-01'])await test(start,width)
  document.title='PASS · FootballSim continental QA'
}
main().catch(e=>{report.textContent+='\nFAIL '+e.message+' '+e.stack?.slice(0,180);document.title='FAIL · FootballSim continental QA'}).finally(()=>parent.postMessage({width:innerWidth,text:report.textContent},'*'))
