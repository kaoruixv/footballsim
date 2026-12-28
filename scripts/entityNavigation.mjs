import assert from 'node:assert/strict'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const load=path=>server.ssrLoadModule('/src/'+path)
  const {MatchCard}=await load('components/MatchCard.tsx')
  const {MatchGoals}=await load('components/MatchGoals.tsx')
  const {MatchSheets}=await load('components/TeamEditor.tsx')
  const {NationModal}=await load('components/NationModal.tsx')
  const {createBaseNations}=await load('data/nations.ts')
  const nations=createBaseNations()
  const match={id:'qa-link',homeId:'france',awayId:'belgium',stage:'GROUP',played:true,homeScore:1,awayScore:0,
    goals:[{teamId:'france',minute:21,scorerName:'Same Name',scorerId:'player-one'},{teamId:'france',minute:22,scorerName:'Same Name'}]}
  const render=(Component,props)=>renderToStaticMarkup(React.createElement(Component,props))
  const before=JSON.stringify({nations,match})
  const card=render(MatchCard,{match,nations,year:2026,onClick:()=>{},onInspectNation:()=>{}})
  assert.match(card,/data-entity-kind="nation" data-entity-id="france"/)
  assert.match(card,/data-entity-kind="nation" data-entity-id="belgium"/)
  assert.match(card,/aria-label="Open match: France vs Belgium"/)
  assert.equal((card.match(/<button\b/g)||[]).length,3,'two independent nation buttons and one fixture button')
  const unknown=render(MatchCard,{match:{...match,awayId:null},nations,onInspectNation:()=>{},onClick:()=>{}})
  assert(!unknown.includes('Open match:'))
  assert.equal((unknown.match(/data-entity-kind="nation"/g)||[]).length,1)
  const goals=render(MatchGoals,{match,names:nations})
  assert.equal((goals.match(/data-entity-kind="player"/g)||[]).length,1)
  assert.match(goals,/data-entity-id="player-one"/)
  const sheets=render(MatchSheets,{report:{duration:90,lineups:{france:[{name:'Same Name',playerId:'player-one',on:0},{name:'Same Name',playerId:'player-two',on:25}]}},names:nations})
  assert.match(sheets,/data-entity-id="player-one"/);assert.match(sheets,/data-entity-id="player-two"/)
  const profile=render(NationModal,{nation:nations.france,year:2026,allNations:nations,tournaments:[],career:[],onClose:()=>{}})
  assert.match(profile,/data-entity-kind="stadium" data-entity-id="/)
  assert.equal(JSON.stringify({nations,match}),before,'link rendering must not mutate game records')
  console.log('Entity navigation SSR: independent match/team actions, missing IDs, duplicate player names, national stadium IDs and read-only rendering passed.')
}finally{await server.close()}
