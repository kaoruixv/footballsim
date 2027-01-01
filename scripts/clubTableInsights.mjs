import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
 const {coefficientView,accessView,positionSnapshots,tableMarks,clinchedRanks}=await server.ssrLoadModule('/src/club/tableInsights.ts')
 const {seasonScores}=await server.ssrLoadModule('/src/engine/club/coefficients.ts')
 const {baseline,associationOrder}=await server.ssrLoadModule('/src/engine/club/pathways.ts')
 const {preview}=await server.ssrLoadModule('/src/club/bridge.ts')
 const pack=JSON.parse(await readFile('club-data/c0-18/2026-01-01/core/ENG.1.json','utf8'))
 const data=coefficientView([pack])
 assert.equal(data.end,2024)
 assert.equal(accessView(data.history,2026).find(a=>a.host==='ENG').slots.filter(s=>s.startsWith('cl.')).length,4)
 assert(!associationOrder(data.history,2027,0).includes('RUS'))
 assert(!associationOrder(data.history,2026,0,true).includes('RUS'))
 assert(associationOrder(data.history,2027,0,true).includes('RUS'))
 const order=baseline.filter(x=>x!=='ENG');order.splice(9,0,'ENG')
 const history=Array.from({length:5},(_,i)=>({year:2026+i,clubs:{},associations:Object.fromEntries(order.map((host,j)=>[host,100-j]))}))
 const eng=accessView(history,2032).find(a=>a.host==='ENG')
 assert.equal(eng.rank,10)
 assert.equal(eng.slots.filter(s=>s.startsWith('cl.')).length,2)
 assert.equal(eng.slots.filter(s=>s==='cl.direct').length,1)
 const e=preview(pack,{})
 // Shared promotion paths must not multiply their playoff winner by group.
 for(const start of ['2026-01-01','2026-07-01']){
   const load=async code=>JSON.parse(await readFile('club-data/c0-18/'+start+'/core/'+code+'.json','utf8'))
   const packs=await Promise.all(['GER.3','GER.4.nord','GER.4.nordost','GER.4.sudwest','GER.4.west','GER.4.bayern','GER.2'].map(load))
   const state={start,packs,editions:[],settings:{},options:{domesticVersion:7,domesticPolicy:'selective-v9'}}
   for(const [p,count,playoffs] of [[packs[0],4,0],[packs[5],2,2],[packs[6],2,1],[await load('ITA.2'),3,2],[await load('ESP.2'),4,0],[await load('ENG.5'),4,0]]){
     const view=preview(p,{})
     view.table??=Object.keys(p.clubs).map((club,i)=>({...e.table[0],club,rank:i+1,played:0,points:0}))
     const zones=(v,st)=>[...tableMarks(v,p,packs,[],st)].flatMap(([id,ms])=>ms.filter(m=>['down','survival'].includes(m.kind)).map(m=>[view.table.findIndex(r=>r.club===id)+1,m.label,!!m.provisional])).sort((a,b)=>a[0]-b[0])
     const expected=view.table.slice(-count-playoffs).map((_,i)=>[view.table.length-count-playoffs+i+1,i<playoffs?'Pl':'R',true])
     assert.deepEqual(zones(view,state),expected,start+' '+p.competition)
     if(p.competition==='GER.4.bayern'){
       const fixtures=[-5,-4].map((n,i)=>({stage:'oberliga-bayern-'+(i+1),home:'challenger'+i,away:view.table.at(n).club}))
       assert.deepEqual(zones({...view,fixtures},state).map(r=>r.slice(1)),[['Pl',false],['Pl',false],['R',true],['R',true],['R',true]])
       assert.equal(zones({...view,season:'2027-28'},state).length,view.table.length-15)
     }
     if(p.competition==='GER.3')assert.deepEqual(zones({...view,season:'2028-29'},state),expected)
     assert.deepEqual(zones(view),expected,'preview '+p.competition)
     assert.deepEqual(zones(view,{...state,packs:[p]}),expected,'unloaded lower-tier standings '+p.competition)
     assert.deepEqual(zones({...view,movements:[{club:view.table[3].club,kind:'relegation',target:'lower'}]},state),[[4,'R',false]])
   }
 }
 // Regression: shared regional draws and Croatia's expansion distinguish
 // automatic sporting places from survival playoffs and actual movement.
 {
   const start='2026-01-01'
   const options={domesticVersion:7,domesticPolicy:'selective-v9'}
   const load=async code=>JSON.parse(await readFile('club-data/c0-18/'+start+'/core/'+code+'.json','utf8'))
   const make=async(code,season)=>{const p=await load(code),v=preview(p,{});v.season=season??v.season;
     v.table??=Object.keys(p.clubs).map((club,i)=>({...e.table[0],club,rank:i+1,played:0,points:0}))
     return [p,v]
   }
   const zone=(p,v,kind)=>{const marks=tableMarks(v,p,[p],[],{start,options,packs:[p],editions:[],settings:{}});return v.table.flatMap((r,i)=>marks.get(r.club)?.some(m=>m.kind===kind)?[i+1]:[])}
   for(const [code,season,down,playoffs] of [
     ['CRO.3','2025-26',2,1],['CRO.2','2025-26',1,0],
     ['HUN.2','2025-26',2,0],['POL.3','2025-26',4,2],
     ['NOR.2','2026',2,1],['SCO.4','2025-26',0,1]
   ]){
     const [p,v]=await make(code,season)
     assert.deepEqual(zone(p,v,'down'),Array.from({length:down},(_,i)=>v.table.length-down+i+1),code+' down')
     assert.deepEqual(zone(p,v,'survival'),Array.from({length:playoffs},(_,i)=>v.table.length-down-playoffs+i+1),code+' playoff')
   }
   const [p,v]=await make('CRO.3','2025-26'),upper=await load('CRO.2')
   const marks=tableMarks(v,p,[p,upper],[],{start,options,packs:[p,upper],editions:[],settings:{}})
   assert.equal(v.table.filter(r=>marks.get(r.club)?.some(m=>m.kind==='up')).length,5)
   assert.equal(v.table.filter(r=>marks.get(r.club)?.some(m=>m.title.includes('one-time league expansion'))).length,4)
   const [champ,table]=await make('ENG.2','2025-26')
   const top=await load('ENG.1')
   for(const [season,n] of [['2025-26',4],['2026-27',6]]){
     table.season=season
     const m=tableMarks(table,champ,[top,champ],[],{start,options,packs:[top,champ],editions:[],settings:{}})
     assert.deepEqual(table.table.flatMap((r,i)=>m.get(r.club)?.some(m=>m.kind==='promotion')?[i+1]:[]),Array.from({length:n},(_,i)=>i+3))
   }
 }
 const {expansionPack}=await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts')
 for(const start of ['2026-01-01','2026-07-01']){
   const p=expansionPack(start,'ITA.4.a')??JSON.parse(await readFile('club-data/c0-18/'+start+'/core/ITA.4.a.json','utf8'))
   const v=preview(p,{})
   v.table??=Object.keys(p.clubs).map((club,i)=>({...e.table[0],club,rank:i+1,played:0,points:0}))
   const zones=(view,state)=>[...tableMarks(view,p,[p],[],state)].flatMap(([id,ms])=>ms.filter(m=>['down','survival'].includes(m.kind)).map(m=>[view.table.findIndex(r=>r.club===id)+1,m.label])).sort((a,b)=>a[0]-b[0])
   assert.deepEqual(zones(v),[[13,'Pl'],[14,'Pl'],[15,'Pl'],[16,'Pl'],[17,'R'],[18,'R']])
   const completed={...v,complete:true,table:v.table.map((r,i)=>({...r,played:34,points:i<=12?40:i===13?40:i===14?33:i===15?32:25}))}
   const state={start,packs:[p],editions:[completed],settings:{'ITA.4.a':'background'},options:{domesticVersion:7,domesticPolicy:'selective-v9'}}
   assert.deepEqual(zones(completed,state),[[14,'Pl'],[15,'Pl'],[16,'R'],[17,'R'],[18,'R']])
 }
 const {openingPacks}=await server.ssrLoadModule('/src/club/opening.ts')
 const {validatePack}=await server.ssrLoadModule('/src/club/database.ts')
 const {create,apply,current}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const saints='94ba13589eaefe7957f6'
 for(const start of ['2026-01-01','2026-07-01']){
   const raw=JSON.parse(await readFile('club-data/c0-18/'+start+'/core/ENG.2.json','utf8'))
   const [opened]=await openingPacks([raw])
   validatePack(opened,start,'ENG.2')
   assert.deepEqual((await openingPacks([raw],'r2-v1'))[0].deductions,raw.deductions)
   if(start==='2026-01-01'){assert.deepEqual(opened.deductions,raw.deductions);continue}
   assert.equal((await openingPacks([opened]))[0].deductions.length,1)
   const initial=create([opened],42,{'ENG.2':'background'})
   const row=state=>current(state,'ENG.2').table.find(r=>r.club===saints)
   assert.equal(row(initial).points,-4)
   const later=row(apply(initial,{type:'advance',through:'2026-12-27'}))
   assert(later.played>0)
   assert.equal(later.points,3*later.won+later.drawn-4)
 }
 const snapshots=positionSnapshots(e,pack)
 assert(snapshots.length>2)
 assert.equal(snapshots.at(-1).positions[e.table[0].club],1)
 assert(positionSnapshots(e,pack,undefined,true).length===1)
 const marks=tableMarks({...e,season:'2031-32'},pack,[pack],history)
 assert.equal([...marks.values()].flat().filter(m=>m.label==='UCL').length,2)
 assert.equal([...marks.values()].flat().filter(m=>m.label==='R').length,3)
 assert(marks.get(e.table[0].club).some(m=>m.label==='UCL'&&m.provisional))
 // Finished league with no linked cup or feeder settlement still shows its zones.
 const pending=tableMarks({...e,season:'2031-32',complete:true,champion:e.table[0].club},pack,[pack],history)
 assert.equal([...pending.values()].flat().filter(m=>m.label==='UCL').length,2)
 assert.equal([...pending.values()].flat().filter(m=>m.label==='R').length,3)
 assert(pending.get(e.table[0].club).some(m=>m.label==='UCL'&&m.provisional))
 assert(pending.get(e.table.at(-1).club).some(m=>m.label==='R'&&m.provisional))
 // The actual entry list overrides an old nomination, including an upgraded EPS slot.
 const winner=e.table[0].club
 const accessState={start:'2026-01-01',options:{domesticPolicy:'season'},editions:[{competition:'UEFA.cl',season:'2032-33',entries:{'cl.direct':[winner]},clubs:e.clubs}]}
 const actual=tableMarks({...e,season:'2031-32',complete:true,movements:[{club:winner,kind:'qualification',target:'UEFA.el'}]},pack,[pack],history,accessState)
 assert.deepEqual(actual.get(winner).filter(m=>['UCL','UEL','UECL'].includes(m.label)).map(m=>[m.label,!!m.provisional]),[['UCL',false]])
 // Matchday 37: use a full double round robin, only one game left per side.
 const fullIds=e.table.map(r=>r.club)
 const fixtures=fullIds.flatMap((home,i)=>fullIds.filter(away=>away!==home).map(away=>({
   id:home+'-'+away,home,away,stage:'league',date:'2027-05-01',counts:true,source:'simulated',
   score:i%2===0&&away===fullIds[i+1]?undefined:{hg:1,ag:0}
 })))
 const points=[90,86,75,70,60,58,56,54,52,50,48,46,44,42,40,38,36,10,8,5]
 const late={...e,season:'2026-27',complete:false,fixtures,table:e.table.map((r,i)=>({...r,played:37,points:points[i]}))}
 const lateState={start:pack.start,date:'2027-05-01',seed:42,packs:[pack,{competition:'ENG.2'}],editions:[],options:{domesticVersion:2}}
 const early=tableMarks(late,pack,lateState.packs,data.history,lateState)
 assert.equal(clinchedRanks(late,pack,lateState).get(fullIds[0]).worst,1)
 assert(early.get(fullIds[0]).some(m=>m.label==='C'&&!m.provisional))
 assert(early.get(fullIds[3]).some(m=>m.label==='UCL'&&!m.provisional))
 assert(early.get(fullIds[19]).some(m=>m.label==='R'&&!m.provisional))
 // R5: a guaranteed league position remains distinct from an actual admission.
 const annexHistory=coefficientView([{...pack,start:'2026-07-01'}]).history
 const annexState={...lateState,options:{domesticVersion:7,uefaPolicy:'linked-v1',qualificationPolicy:'annex-v1'}}
 const annexLate=tableMarks(late,pack,lateState.packs,annexHistory,annexState)
 assert(annexLate.get(fullIds[3]).some(m=>m.label==='UCL'&&!m.provisional))
 assert(annexLate.get(fullIds[4]).some(m=>m.label==='UEL'&&m.provisional),'Top-five side can still fall to 6th')
 const guaranteedUEL={...late,table:late.table.map((r,i)=>i===4?{...r,points:64}:r)}
 assert(tableMarks(guaranteedUEL,pack,lateState.packs,annexHistory,annexState).get(fullIds[4]).some(m=>m.label==='UEL'&&m.provisional))
 assert(tableMarks(late,pack,lateState.packs,data.history,annexState).get(fullIds[3]).some(m=>m.label==='UCL'&&m.provisional),'Incomplete access reference cannot confirm a UEFA berth')
 const tied={...late,table:late.table.map((r,i)=>i===1?{...r,points:87}:r)}
 assert(!tableMarks(tied,pack,lateState.packs,data.history,lateState).get(fullIds[0]).some(m=>m.label==='C'))
 const missing={...late,fixtures:late.fixtures.slice(1)}
 assert.equal(clinchedRanks(missing,pack,lateState).size,0)
 const lowerPack=JSON.parse(await readFile('club-data/c0-18/2026-01-01/core/ENG.2.json','utf8'))
 const lower=preview(lowerPack,{})
 const lowerIds=lower.table.map(r=>r.club)
 const lowerFixtures=lowerIds.flatMap((home,i)=>lowerIds.filter(away=>away!==home).map(away=>({
   id:home+'-'+away,home,away,stage:'league',date:'2027-05-01',counts:true,source:'simulated',
   score:i%2===0&&away===lowerIds[i+1]?undefined:{hg:1,ag:0}
 })))
 const lowerLate={...lower,season:'2026-27',complete:false,fixtures:lowerFixtures,
   table:lower.table.map((r,i)=>({...r,played:45,points:i===0?110:i===1?97:80-i}))}
 const promoted=tableMarks(lowerLate,lowerPack,[pack,lowerPack],data.history,{...lateState,packs:[pack,lowerPack]})
 assert(promoted.get(lowerIds[1]).some(m=>m.label==='P'&&!m.provisional))
 // A club can be certain of the playoff without knowing its seed.
 const clear=lowerLate.table.map((r,i)=>({...r,points:i<8?110-5*i:70-i}))
 const playoff=tableMarks({...lowerLate,table:clear},lowerPack,[pack,lowerPack],data.history,lateState)
 assert.equal([...playoff.values()].flat().filter(m=>m.kind==='promotion'&&!m.provisional).length,6)
 const rules={leagues:{'ENG.2':{calendar:'winter',promotion:{to:'ENG.1',automatic:2,challenge:true}}}}
 const challenged=tableMarks({...late,table:late.table.map((r,i)=>({...r,points:100-5*i}))},pack,[pack,lowerPack],data.history,
   {...lateState,options:{...lateState.options,...rules}})
 assert(challenged.get(fullIds[17]).some(m=>m.kind==='survival'&&!m.provisional))
 assert.equal([...challenged.values()].flat().filter(m=>m.kind==='down'&&!m.provisional).length,2)
 const undecided=tableMarks({...late,fixtures:[...late.fixtures,{stage:'title',home:fullIds[0],away:fullIds[1]}]},pack,[pack],data.history,lateState)
 assert(!undecided.get(fullIds[0]).some(m=>m.kind==='champion'))
 const reserve=tableMarks(late,pack,[pack],data.history,{...lateState,options:{...lateState.options,reserveParents:{[fullIds[0]]:fullIds[1]}}})
 assert(!reserve.get(fullIds[0]).some(m=>m.kind==='ucl'))
 const {rowOutcome,confirmedMarks}=await server.ssrLoadModule('/src/club/StandingsPresentation.tsx')
 const inf=(marks,id)=>confirmedMarks(marks.get(id)).map(m=>m.label)
 assert.deepEqual(inf(marks,fullIds[0]),[],'Provisional league leaders have no INF')
 assert.equal(rowOutcome(marks.get(fullIds[0])).kind,'NONE','UEFA routes are neutral')
 const closeRace={...late,table:late.table.map((r,i)=>({...r,points:[70,69,68,68,67,60][i]??50-i}))}
 const closeMarks=tableMarks(closeRace,pack,lateState.packs,annexHistory,annexState)
 assert.equal(clinchedRanks(closeRace,pack,annexState).get(fullIds[0]).worst,5)
 assert.deepEqual(inf(closeMarks,fullIds[0]),[],'A minimum berth is not an exact destination')
 assert.deepEqual(inf(tableMarks({...closeRace,table:closeRace.table.map((r,i)=>i===5?{...r,points:67}:r)},pack,lateState.packs,data.history,lateState),fullIds[0]),[],'Legacy access also needs a definite destination')
 assert.deepEqual(inf(tableMarks(closeRace,pack,lateState.packs,data.history,annexState),fullIds[0]),[],'Unknown allocation must not appear as confirmed')
 const promotionRace={...lowerLate,table:lowerLate.table.map((r,i)=>({...r,points:[90,89,88,87,86,85,84,83][i]??60-i}))}
 const promotionMarks=tableMarks(promotionRace,lowerPack,[pack,lowerPack],data.history,lateState)
 assert.deepEqual(inf(promotionMarks,lowerIds[0]),[],'Automatic promotion is still possible so a playoff is not guaranteed')
 assert.equal(rowOutcome(promotionMarks.get(lowerIds[0])).kind,'DIRECT')

 assert.equal(rowOutcome(challenged.get(fullIds[17])).kind,'BUBBLE')
 assert.equal(rowOutcome(challenged.get(fullIds[19])).kind,'RELEGATED')
 // A settled head-to-head can rule out an isolated points tie, but not
 // when a third team can join the mini-table or the pair still has a game.
 const h2hState={...lateState,options:{...lateState.options,rankings:{'ENG.1':{order:['headPoints','gd']}}}}
 const h2h={...late,fixtures:fixtures.map(f=>f.home===fullIds[2]&&f.away===fullIds[0]?{...f,score:{hg:0,ag:1}}:f),
   table:late.table.map((r,i)=>({...r,points:i===1?89:i===2?87:r.points}))}
 assert.equal(clinchedRanks(h2h,pack,h2hState).get(fullIds[0]).worst,3)
 const isolated={...h2h,table:h2h.table.map((r,i)=>i===1?{...r,points:85}:r)}
 assert.equal(clinchedRanks(isolated,pack,h2hState).get(fullIds[0]).worst,1)
 assert.equal(clinchedRanks(tied,pack,h2hState).get(fullIds[0]).worst,2)
 assert.deepEqual(inf(playoff,lowerIds[2]),['Pl'])
 assert.deepEqual(inf(challenged,fullIds[17]),['Pl'])
 assert.equal(rowOutcome(early.get(fullIds[0])).primary.label,'C')
 assert.match(rowOutcome(early.get(fullIds[0])).label,/Champion.*UCL/)
 const denied={...annexState,options:{...annexState.options,regulations:{'UEFA/2027-28':{excluded:[fullIds[3]]}}}}
 assert.deepEqual(inf(tableMarks(late,pack,lateState.packs,annexHistory,denied),fullIds[3]),[])
 for(const [competition,label] of Object.entries({'AFC.elite':'ACLE','CAF.cl':'CAFCL','CCAF.cc':'CCC','CONM.lib':'LIB','OFC.cl':'OCL'})){
   const next={competition,season:/^(AFC|CAF)/.test(competition)?'2027-28':'2027',clubs:e.clubs,
     globalQualification:[{club:winner,status:'simulated',knownBy:'2027-01-01'}]}
   const field={...e,season:'2026',complete:true}
   const read=edition=>tableMarks(field,pack,[pack],[],{...lateState,editions:[edition]})
   assert.deepEqual(inf(read(next),winner),[label])
   assert.equal(rowOutcome(read(next).get(winner)).kind,'NONE')
   assert.deepEqual(inf(read({...next,deferred:true}),winner),[])
   assert.deepEqual(inf(read({...next,globalQualification:[]}),winner),[])
 }
 // Run a real playoff, change the deciding score, and reopen both historical
 // tables from serialized state. Neither the losers nor stale winners keep Pl.
 const pair=[pack,lowerPack]
 const startState=create(pair,42,{'ENG.1':'background','ENG.2':'background'},{domesticPolicy:'selective-v1'})
 const julyOpening='2026-07-01'
 const julyPair=await Promise.all(['ENG.1','ENG.2'].map(code=>readFile('club-data/c0-18/'+julyOpening+'/core/'+code+'.json','utf8').then(JSON.parse)))
 const sixStart=create(julyPair,42,{'ENG.1':'background','ENG.2':'background'},{domesticVersion:7,domesticPolicy:'selective-v9'})
 const sixEnd=apply(sixStart,{type:'advance',through:'2027-06-30'})
 const six=sixEnd.editions.find(g=>g.competition==='ENG.2'&&g.season==='2026-27')
 const stages=name=>six.fixtures.filter(f=>f.stage===name)
 const rank=id=>six.table.find(r=>r.club===id).rank
 assert.deepEqual(stages('eliminator').map(f=>[rank(f.home),rank(f.away)]),[[5,8],[6,7]])
 assert.equal(stages('promotion-SF').length,4)
 assert.equal(stages('promotion-final').length,1)
 assert(stages('promotion-final')[0].neutral)
 assert.equal(six.movements.filter(m=>m.kind==='promotion').length,3)
 const season=current(startState,'ENG.2').season
 const done=apply(startState,{type:'advance',through:'2026-06-30'})
 const edition=s=>s.editions.find(g=>g.competition==='ENG.2'&&g.season===season)
 const final=edition(done).fixtures.find(f=>f.stage==='promotion-final'&&f.deciding)
 const semis=edition(done).fixtures.filter(f=>f.stage==='promotion-SF')
 const firstLeg=semis.find(f=>f.leg===1)
 const secondLeg=semis.find(f=>f.firstLeg===firstLeg.id)
 const before=apply(startState,{type:'advance',through:firstLeg.date})
 const unchanged=JSON.stringify(edition(before).table)
 const roundStatus=(state,id)=>{
   const division=edition(state)
   const result=rowOutcome(tableMarks(division,lowerPack,pair,[],state).get(id))
   assert.equal(JSON.stringify(division.table),unchanged)
   return [result.kind,result.primary?.label]
 }
 const editLeg=(s,match,score)=>apply(s,{type:'edit',competition:'ENG.2',season,match,score})
 const one=editLeg(before,firstLeg.id,{hg:2,ag:0})
 for(const id of [firstLeg.home,firstLeg.away])assert.deepEqual(roundStatus(one,id),['PLAYOFF','Pl'])
 const penalties=editLeg(one,secondLeg.id,{hg:2,ag:0,regulation:[2,0],kicks:[5,4]})
 assert.deepEqual(roundStatus(penalties,secondLeg.home),['PLAYOFF','Pl'])
 assert.deepEqual(roundStatus(penalties,secondLeg.away),['NONE',undefined])
 const reversed=editLeg(penalties,secondLeg.id,{hg:2,ag:1,regulation:[2,0]})
 assert.deepEqual(roundStatus(reversed,secondLeg.home),['NONE',undefined])
 assert.deepEqual(roundStatus(JSON.parse(JSON.stringify(reversed)),secondLeg.away),['PLAYOFF','Pl'])
 for(const f of semis.filter(f=>f.tie!==firstLeg.tie))assert.deepEqual(roundStatus(reversed,f.home),['PLAYOFF','Pl'])
 assert.equal(JSON.stringify(edition(done).table),unchanged)
 const checkFinal=(state,expected)=>{
   const saved=JSON.parse(JSON.stringify(state))
   const division=edition(saved)
   const labels=tableMarks(division,lowerPack,pair,[],saved)
   const teams=new Set(division.fixtures.filter(f=>f.stage.startsWith('promotion-')).flatMap(f=>[f.home,f.away]))
   assert.equal(teams.size,4)
   for(const club of teams){
     const outcome=rowOutcome(labels.get(club))
     assert.equal(outcome.kind,club===expected?'DIRECT':'NONE')
     assert.equal(outcome.primary?.label,club===expected?'P':undefined)
   }
 }
 checkFinal(done,final.winner)
 const flipped=apply(done,{type:'edit',competition:'ENG.2',season,match:final.id,score:final.winner===final.home?{hg:0,ag:3}:{hg:3,ag:0}})
 checkFinal(flipped,final.winner===final.home?final.away:final.home)
 checkFinal(apply(done,{type:'advance',through:'2026-09-01'}),final.winner)
 // A deciding survival tie is final even while a parallel tie remains open.
 const mixed={...lateState,options:{...lateState.options,leagues:{'ENG.2':{calendar:'winter',promotion:{to:'ENG.1',automatic:2,challenges:2}}}}}
 const incumbent=fullIds[16],other=fullIds[17],challenger=lowerIds[2],rival=lowerIds[3]
 const cross=(fixtures,options=mixed.options)=>{
   const upper={...late,movements:[]},lower={...lowerLate,fixtures}
   const state={...mixed,options,editions:[upper,lower]}
   return (id)=>{
     const isUpper=fullIds.includes(id)
     const out=rowOutcome(tableMarks(isUpper?upper:lower,isUpper?pack:lowerPack,pair,[],state).get(id))
     return [out.kind,out.primary?.label]
   }
 }
 const pendingTie={stage:'survival-2',home:other,away:rival,leg:2,deciding:true}
 const aggregate={stage:'survival-1',home:incumbent,away:challenger,leg:2,deciding:true,score:{hg:1,ag:0}}
 const success=cross([pendingTie,{...aggregate,winner:challenger}])
 assert.deepEqual(success(incumbent),['RELEGATED','R'])
 assert.deepEqual(success(challenger),['DIRECT','P'])
 assert.deepEqual(success(other),['BUBBLE','Pl'])
 assert.deepEqual(success(rival),['PLAYOFF','Pl'])
 const survives=cross([pendingTie,{...aggregate,winner:incumbent}])
 for(const id of [incumbent,challenger])assert.deepEqual(survives(id),['NONE',undefined])
 const bracketRules={...mixed.options,leagues:{'ENG.2':{calendar:'winter',promotion:{to:'ENG.1',automatic:2,playoff:4,includeIncumbent:true}}}}
 const semifinal={...aggregate,stage:'promotion-SF',winner:incumbent}
 const active=cross([semifinal],bracketRules)
 assert.deepEqual(active(incumbent),['BUBBLE','Pl'])
 assert.deepEqual(active(challenger),['NONE',undefined])
 const won=cross([semifinal,{...semifinal,stage:'promotion-final',away:rival}],bracketRules)
 assert.deepEqual(won(incumbent),['NONE',undefined])
 assert.deepEqual(won(rival),['NONE',undefined])
 const lost=cross([{...semifinal,winner:challenger}],bracketRules)
 assert.deepEqual(lost(incumbent),['RELEGATED','R'])
 assert.deepEqual(lost(challenger),['PLAYOFF','Pl'])
 const uefa={...pack,tier:null,competition:'UEFA.cl'}
 const field=[...e.table,...lower.table.slice(0,16)]
 const leaguePhase=tableMarks({...e,table:field,competition:uefa.competition,champion:field[12].club},uefa,[uefa],[])
 assert.equal([...leaguePhase.values()].filter(list=>rowOutcome(list).kind==='PLAYOFF').length,0)
 assert.equal([...leaguePhase.values()].filter(list=>rowOutcome(list).kind==='DIRECT').length,0)
 const uefaIds=field.map(r=>r.club)
 const circle=uefaIds.flatMap((home,i)=>[1,2,3,4].map(distance=>({
   id:home+'-'+distance,home,away:uefaIds[(i+distance)%36],stage:'league',counts:true,
   score:distance===4?undefined:{hg:1,ag:0}
 })))
 const livePhase={...e,competition:'UEFA.cl',table:field.map((r,i)=>({...r,played:6,points:i===0?16:i<11?13:i<19?10:5})),fixtures:circle,movements:[]}
 const liveMarks=tableMarks(livePhase,uefa,[uefa],[],lateState)
 assert.equal(clinchedRanks(livePhase,uefa,lateState).get(uefaIds[0]).worst,19)
 assert.deepEqual(inf(liveMarks,uefaIds[0]),[],'Round of 16 remains possible')
 assert.equal(rowOutcome(liveMarks.get(uefaIds[0])).kind,'NONE','League phase is neutral')
 assert.deepEqual(inf(liveMarks,uefaIds[1]),[])
 assert.deepEqual(inf(liveMarks,uefaIds[18]),[],'Unsecured playoff zone stays blank')
 const direct={...livePhase,table:livePhase.table.map((r,i)=>({...r,points:i===0?18:i<8?13:10}))}
 assert.deepEqual(inf(tableMarks(direct,uefa,[uefa],[],lateState),uefaIds[0]),['R16'])
 const finished={...livePhase,fixtures:circle.map(f=>({...f,score:{hg:1,ag:0}})),table:livePhase.table.map(r=>({...r,played:8}))}
 const finalMarks=tableMarks(finished,uefa,[uefa],[],lateState)
 assert.equal([...finalMarks.values()].flatMap(confirmedMarks).filter(m=>m.label==='R16').length,8)
 assert.equal([...finalMarks.values()].flatMap(confirmedMarks).filter(m=>m.label==='PO').length,16)

 const groups=[fullIds.slice(0,5),fullIds.slice(5,10)]
 const pendingCup={...e,competition:'SCO.LeagueCup',splits:groups,table:e.table.slice(0,10),fixtures:[]}
 const bubble=tableMarks(pendingCup,{...pack,tier:null},[],[])
 assert(bubble.get(fullIds[1]).some(m=>m.kind==='comparison'&&m.provisional))
 const drawnCup=tableMarks({...pendingCup,fixtures:[{stage:'R16',home:fullIds[1],away:fullIds[5]}]},{...pack,tier:null},[],[])
 assert.equal(rowOutcome(drawnCup.get(fullIds[1])).kind,'NONE')
 assert(!drawnCup.has(fullIds[6]))
 // Live association gain uses both known English entrants, not only the one that played.
 const clubs={a:{association:'ENG'},b:{association:'ENG'},c:{association:'ITA'}}
 const live=seasonScores(2026,[{competition:'UEFA.cl',clubs,entries:{'cl.direct':['a','b','c']},table:[{club:'a',rank:1},{club:'b',rank:2},{club:'c',rank:3}],
   fixtures:[{stage:'league',home:'a',away:'c',counts:true,score:{hg:1,ag:0}},{stage:'league',home:'b',away:'c',counts:true}]}],undefined,true)
 assert.equal(live.associations.ENG,7)
 assert.equal(live.clubs.a,8)
 assert.equal(live.clubs.b,6)
 const july=coefficientView([{...pack,start:'2026-07-01'}])
 assert.equal(july.currentYear,2026)
 assert.equal(july.annual.get(2025).associations.ENG>0,true)
 const c=e.table.at(-1).club
 const confirmed=tableMarks({...e,complete:true,movements:[{club:c,kind:'relegation',target:'ENG.2'}]},pack,[pack],history)
 assert.equal(confirmed.get(c)[0].label,'R')
 assert(!confirmed.get(c)[0].provisional)
 // A regular split with reset points must not rank teams across groups.
 const ids=e.table.slice(0,4).map(r=>r.club)
 const fakePack={...pack,season:'2031-32',clubs:Object.fromEntries(ids.map(id=>[id,e.clubs[id]])),standings:undefined,deductions:[]}
 const game=(id,stage,date,home,away,hg,ag)=>({id,stage,date,home,away,score:{hg,ag},counts:true,source:'simulated'})
 const games=[game('a','league','2031-08-01',ids[0],ids[1],4,0),game('b','league','2031-08-01',ids[2],ids[3],1,0),
   game('c','split-1','2032-01-01',ids[0],ids[1],0,1),game('d','split-2','2032-01-01',ids[2],ids[3],1,9),
   game('e','split-1','2032-01-08',ids[0],ids[1],0,1)]
 const split={...e,season:'2031-32',clubs:fakePack.clubs,table:[ids[1],ids[0],ids[3],ids[2]].map(id=>e.table.find(r=>r.club===id)),
   fixtures:games,splits:[ids.slice(0,2),ids.slice(2)],movements:[]}
 const state={start:'2026-01-01',seed:42,options:{leagues:{'ENG.1':{calendar:'winter',split:{sizes:[2,2],legs:2,carry:'reset'}}}}}
 const splitRanks=clinchedRanks(split,fakePack,state)
 assert.deepEqual(splitRanks.get(ids[1]),{best:1,worst:1})
 assert(!splitRanks.has(ids[2]),'Incomplete split schedule must not prove a place')
 const prior=positionSnapshots(split,fakePack,state,true).at(-1)
 assert.equal(prior.positions[ids[1]],1)
 assert.equal(prior.positions[ids[3]],3)
 assert.equal(positionSnapshots(split,fakePack,state).at(-1).positions[ids[3]],3)
 // Date order, games in hand, and administrative changes are independent
 // of the source matchday number. Playoff scores do not enter the trace.
 const roll=positionSnapshots(split,fakePack,state)
 assert.equal(roll[1].points[ids[0]],0)
 assert.equal(roll[1].points[ids[1]],3)
 assert.equal(roll[1].played[ids[1]],1)
 const delayed={...games[1],date:'2031-08-04',round:1,originalDate:'2031-08-01'}
 const after={...split,splits:undefined,fixtures:[delayed,{...games[0],round:1},
   game('po','promotion-final','2031-08-06',ids[1],ids[3],8,0)],
   table:ids.map(club=>({club,played:1,points:club===ids[0]?1:club===ids[2]?3:0}))}
 const historyPack={...fakePack,deductions:[{knownBy:'2031-08-02',club:ids[0],delta:-2}]}
 const daily=positionSnapshots(after,historyPack,state)
 assert.deepEqual(daily.map(s=>s.date),['2031-08-01','2031-08-02','2031-08-04'])
 assert.deepEqual(daily.map(s=>s.points[ids[0]]),[3,1,1])
 assert.deepEqual(daily.map(s=>s.played[ids[2]]),[0,0,1])
 assert.deepEqual(daily[1].games,[])
 assert.equal(daily[2].games[0].round,1)
 assert.deepEqual(positionSnapshots({...after,fixtures:[delayed]},historyPack,state),[])
 const {eloPoints}=await server.ssrLoadModule('/src/club/profiles/LeagueHistory.tsx')
 const ledger=['2031-01-01','2031-07-01','2032-01-01','2032-07-01','2033-01-01'].map((date,i)=>({date,changes:{[ids[0]]:{after:1400+i}}}))
 const checkpoints=eloPoints(after,daily,{ratingHistory:ledger})
 assert.deepEqual(checkpoints.map(p=>p.values[ids[0]]),[1401,1402,1403])
 assert.equal(checkpoints[0].values[ids[1]],undefined)
 assert.equal(checkpoints[0].league,undefined)
 assert.equal(checkpoints[1].league.date,delayed.date)
 const {matchSummary}=await server.ssrLoadModule('/src/club/profiles/Schedule.tsx')
 const leg={...games[0],score:{hg:2,ag:1}}
 const tie={...leg,home:leg.away,away:leg.home,id:'return',firstLeg:leg.id,score:{hg:1,ag:0,regulation:[1,0],kicks:[3,4]}}
 const readMatch=fixture=>matchSummary(leg.home,{edition:{...after,fixtures:[leg,fixture]},fixture})
 assert.equal(readMatch(tie).extras,'AET · Pens 4–3 · Agg 2–2')
 assert.equal(readMatch(tie).venue,'A')
 assert.equal(readMatch(tie).result,'L')
 assert.equal(readMatch({...tie,neutral:true}).venue,'N')
 assert.equal(readMatch({...leg,score:undefined,counts:false}).status,'Cancelled')
 assert.equal(readMatch({...leg,counts:false}).status,'Annulled')
 assert.equal(readMatch({...leg,score:undefined}).status,'Upcoming')
 assert.equal(readMatch({...leg,score:undefined,originalDate:'2031-07-20'}).status,'Postponed')
 assert.equal(readMatch({...leg,historicalUnknown:true}).score,undefined)
 {
const original=globalThis.fetch
globalThis.fetch=async url=>{
 const path=String(url).split('/clubs/')[1]?.replace(/^(c0-18)\/catalogue\/(2026-\d\d-01)\.json$/, '$1/$2/index.json')
 assert(path&&!path.includes('..'),String(url))
 return new Response(await readFile(new URL('../club-data/'+path,import.meta.url)),{headers:{'Content-Type':'application/json'}})
}
try{
 const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
 const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
 const {create,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const db=new ClubDatabase(),opts={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1'}
 for(const start of ['2026-01-01','2026-07-01']){
 const settings=resolveSelection({'ESP.2':'background'},start)
 const packs=await db.load(start,settings)
 const s=create(packs,73,settings,opts)
 const pack=packs.find(p=>p.competition==='ESP.2')
 const e=s.editions.find(e=>e.competition==='ESP.2')
 const feeders=s.editions.filter(e=>e.competition.startsWith('ESP.3.'))
 assert.equal(feeders.length,2)
 assert.equal(feeders.every(e=>!!e.deferred),start==='2026-01-01')
 const marks=tableMarks(e,pack,packs,[],s)
 assert.deepEqual(e.table.filter(r=>rowOutcome(marks.get(r.club)).kind==='RELEGATED').map(r=>r.rank),[19,20,21,22])
 for(const row of e.table.slice(-4)){
   const zone=marks.get(row.club).find(m=>m.kind==='down')
   assert(zone?.provisional&&!confirmedMarks(marks.get(row.club)).some(m=>m.kind==='down'))
   if(start==='2026-01-01')assert.match(zone.title,/lower-tier standings unavailable/)
 }
 }
 }finally{globalThis.fetch=original}
 }
 console.log('Club table insights: cutoff, dynamic rank 10 allocation, position snapshots, arrows, provisional and confirmed status passed')
}finally{await server.close()}
