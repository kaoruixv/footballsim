import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try {
  const load=path=>server.ssrLoadModule('/src/'+path)
  const render=(component,props)=>renderToStaticMarkup(React.createElement(component,props))
  const {recentForm}=await load('club/recentForm.ts')
  const {clubProfileRecord}=await load('club/profiles/model.ts')
  const {matchSummary}=await load('club/profiles/Schedule.tsx')
  const {ClubStats,Matches,LinkedCompetitionEdition}=await load('club/Competition.tsx')
  const {schedule}=await load('club/CalendarControls.tsx')
  const {calendarView}=await load('club/calendarView.ts')
  const {CombinedNationalView}=await load('club/CombinedNationalView.tsx')
  const {SeasonTimeline}=await load('club/SeasonTimeline.tsx')
  const {TopBar}=await load('components/TopBar.tsx')
  const {TournamentView}=await load('components/TournamentView.tsx')
  const {startCombinedNational,activeNationalFixtures}=await load('engine/combinedNational.ts')
  const {create,change}=await load('club/saves.ts')
  const start='2026-01-01',competition='ENG.1'
  const pack=JSON.parse(await readFile('club-data/c0-18/'+start+'/core/'+competition+'.json'))
  const timeline=change(create('Temporal views',start,[pack],{[competition]:'background'},42,'half-year-v1'),{type:'begin'})
  const initial=timeline.snapshot.simulation.state
  const league=initial.editions.find(e=>e.competition===competition)
  const first=league.fixtures.find(f=>!f.score&&f.counts&&!f.historicalUnknown)
  const id=first.home
  const stored=change(timeline,{type:'edit',competition,match:first.id,score:{hg:5,ag:0}})
  const state=stored.snapshot.simulation.state
  const edition=state.editions.find(e=>e.competition===competition)
  const fixture=edition.fixtures.find(f=>f.id===first.id)
  assert.deepEqual(fixture.score,{hg:5,ag:0})
  assert.deepEqual(recentForm(edition.fixtures,first.date),recentForm(league.fixtures,first.date))
  assert.deepEqual(clubProfileRecord(stored,id).rows,clubProfileRecord(timeline,id).rows)
  assert.equal(clubProfileRecord(stored,id).upcoming[0].fixture.id,first.id)
  assert.equal(matchSummary(id,{edition,fixture},pack,first.date).result,undefined)
  const pending=render(Matches,{edition,state,focus:first.id,act(){},playable:true})
  assert.match(pending,/Predetermined/)
  assert.match(pending,/Edit result/)
  assert.doesNotMatch(pending,/Sim Match/)
  const after=change(stored,{type:'advance',through:first.date})
  const advanced=after.snapshot.simulation.state
  assert.equal(clubProfileRecord(after,id).played[0].fixture.id,first.id)
  assert.equal(recentForm(edition.fixtures,advanced.date).get(id).at(-1).result,'W')
  assert.equal(matchSummary(id,{edition,fixture},pack,advanced.date).result,'W')
  // The competition and profile default to the live table even after the
  // whole season has been simulated. The editable fixture tree remains intact.
  const table=t=>render(LinkedCompetitionEdition,{timeline:t,pack,edition:t.snapshot.simulation.state.editions.find(e=>e.competition===competition)})
  const rows=html=>html.match(/<tr[^>]*data-zone=[\s\S]*?<\/tr>/g)
  const finished=change(timeline,{type:'simulateCompetition',competition,season:league.season})
  const projection=finished.snapshot.simulation.state.editions.find(e=>e.competition===competition)
  assert(projection.complete&&projection.champion)
  const markup=table(finished)
  assert.match(markup,/aria-pressed="true">Current/)
  assert.match(markup,/aria-pressed="false">Projected/)
  assert.doesNotMatch(markup,/Champion ·/)
  assert.equal(rows(markup).length,league.table.length)
  assert.deepEqual(rows(markup),rows(table(timeline)))
  assert.equal(clubProfileRecord(finished,projection.champion).honours.length,0)
  const through=projection.fixtures.map(f=>f.date).sort().at(-1)
  const final=change(finished,{type:'advance',through})
  assert.match(table(final),/Champion ·/)
  assert.doesNotMatch(table(final),/Standings view/)
  assert.equal(clubProfileRecord(final,projection.champion).honours.length,1)
  assert.equal(finished.date,start)
  const player={...fixture,players:{duration:90,lineups:{[id]:[{name:'Detailed test',on:0}]}}}
  const compact={...fixture,id:'compact',compact:{scorers:[{teamId:id,name:'Compact test'}]}}
  const stats=date=>render(ClubStats,{edition:{...edition,fixtures:[player,compact]},state:{...state,date}})
  assert.doesNotMatch(stats(first.date),/Detailed test|Compact test|Simulated team statistics/)
  const realised=stats(advanced.date)
  assert.match(realised,/Detailed test/)
  assert.match(realised,/Compact test/)

  const date='2026-07-01',national=startCombinedNational(date,date,42)
  const cup=national.world.ongoingTournaments.find(t=>t.type==='WORLD_CUP')
  const match=activeNationalFixtures(cup).find(m=>!m.played&&m.homeId&&m.awayId)
  match.predetermined={...match,played:true,homeScore:2,awayScore:1,stats:{privateReport:true}}
  const calendar=calendarView(national)
  const row=calendar.editions.find(e=>e.id===cup.id).dates.find(d=>d.match.id===match.id)
  assert(row.scheduled&&!row.match.played&&row.match.homeScore==null)
  assert.equal(row.match.predetermined.homeScore,2)
  assert(!('stats' in row.match.predetermined))
  const upcoming=schedule(state,calendar,competition,'all','',1000,false,[competition])
  assert.equal(upcoming.shown.find(f=>f.competition===competition&&f.id===first.id)?.predetermined,'5 – 0')
  assert.equal(upcoming.shown.find(f=>f.competition===cup.id&&f.id===match.id)?.predetermined,'2 – 1')
  assert.equal(upcoming.nextPinned.date,first.date)
  assert(!schedule({...state,date:'2027-01-01'},undefined,competition,'all','',1000).shown.some(f=>f.id===first.id))
  // Shared calendar projects only the compact flag identity and both national
  // fixture surfaces use the same home/away alignment classes as club rows.
  const nation=national.world.nations[match.homeId]
  assert.deepEqual(calendar.nationFlags[match.homeId],{id:nation.id,name:nation.name,code:nation.code,colors:nation.colors})
  const scheduledNational=upcoming.shown.find(f=>f.competition===cup.id&&f.id===match.id)
  assert.equal(scheduledNational.homeNation.id,match.homeId)
  assert.equal(scheduledNational.awayNation.id,match.awayId)
  const rowFlag=(markup,id)=>markup.match(new RegExp('<button[^>]*data-entity-id="'+id+'"[^>]*>[\\s\\S]*?<\\/button>'))?.[0]
  const assertFlags=markup=>{
    const home=rowFlag(markup,match.homeId),away=rowFlag(markup,match.awayId)
    assert(home&&away)
    assert.match(home,/home-side/)
    assert.match(home,/title=/)
    assert.match(away,/title=/)
  }
  const timelineMarkup=render(SeasonTimeline,{state,fixtures:{...upcoming,shown:[scheduledNational]},selected:competition,combined:true,
    scope:'all',query:'',limit:24,loadHistory(){}})
  assertFlags(timelineMarkup)
  const html=render(CombinedNationalView,{calendar,date,game:{competition:cup.id,id:match.id}})
  // Group standings precede the pair; isolate the actual fixture list.
  assertFlags(html.slice(html.indexOf('<ul class="divide-y divide-line">')))
  const header=render(TopBar,{embedded:true,embeddedStatus:'Shared save',state:national.world,activeScreen:'TOURNAMENT',
    onOpenStartPage(){},homeLabel:'Return to club competitions',onChangeYear(){},onSimDecade(){}})
  assert.match(header,/club-national-command/)
  assert.match(header,/Shared save/)
  assert.match(header,/>Return to club competitions<\/button>/)
  assert.doesNotMatch(header,/lucide-house|lucide-sun|lucide-moon/)
  assert.match(html,/Predetermined · 2 – 1/)
  assert.match(html,/Play through date/)
  assert.doesNotMatch(html,/Sim Match/)
  // A projected knockout tree may coexist with the GROUPS phase until actual
  // group scores activate; the national studio must still offer round actions.
  const reservedGroup=g=>({...g,officialTable:undefined,matches:g.matches.map(m=>({
    ...m,played:false,homeScore:null,awayScore:null,predetermined:{...m,played:true,homeScore:1,awayScore:0},
  }))})
  const projected={...cup,status:'GROUPS',groups:cup.groups.map(reservedGroup),
    knockoutMatches:cup.knockoutMatches.map(m=>({...m,played:false,predetermined:undefined})),
  }
  const hub=t=>render(TournamentView,{state:{...national.world,activeTournament:t},sharedCutoff:date})
  const projectedHub=hub(projected)
  assert.match(projectedHub,/Projected knockout bracket/)
  assert.match(projectedHub,/Play next round/)
  assert.match(projectedHub,/Simulate to final/)
  assert.doesNotMatch(projectedHub,/Sim All Groups|Sim Matchday/)
  const groupOnly=hub({...projected,knockoutMatches:[]})
  assert.match(groupOnly,/Generate projected knockout bracket/)
  assert.match(groupOnly,/Live standings/)
  assert.doesNotMatch(groupOnly,/Sim All Groups|Sim Matchday/)
  const bookedHub=hub({...projected,knockoutMatches:projected.knockoutMatches.map(m=>
    m.homeId&&m.awayId?{...m,predetermined:{...m,played:true,homeScore:2,awayScore:1}}:m)})
  assert.match(bookedHub,/All available knockout results predetermined/)
  assert.doesNotMatch(bookedHub,/Play next round|Simulate to final/)
  console.log('PASS current and projected standings, honours, chronological club form, profiles, detailed and compact stats, editable pending fixtures and national calendar')
} finally { await server.close() }
