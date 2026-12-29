import cafNational160 from '../cafNational160.json'
import tunisia160 from '../tunisiaCup160.json'
import {egyptCupField} from '../egyptCup'
import {ghanaCupField} from '../ghanaCup'
import {algeriaCupField} from '../algeriaCup'
import {confirmedPro2027,pro2027} from './professional'
import {regionalDraw,regionalPlan,rollingOrder,settledCup,domesticChampion,type DomesticLink,type DomesticResult} from './regional'
import {oceaniaPlan} from './oceania'
import {northPlan} from './north'
import {southPlan} from './south'
import {regionalProjection,centralPerformance} from './january'
import {northAmericanCupPack,northAmericanCupRule} from '../northAmericanCupData'
import {Calendar,day,warning} from '../calendar'
import {expansionPack} from '../domesticExpansion'
import {check,shuffle} from '../match'
import {roundRobin,leaguePhase,standings,unique} from '../formats'
import type {Edition,Pack,Row,Ranking,Start} from '../types'
import {continental,cups,season,type Cup,type RecordGame} from './catalogue'
import {futureAccess,type FutureAccessPlan,type EligiblePool} from './access'
import type {Award,Confederation} from './qualification'

const conf:Record<string,Confederation>={AFC:'AFC',CAF:'CAF',CONM:'CONMEBOL',CCAF:'CONCACAF',OFC:'OFC'}
export const premier:Partial<Record<Cup,Confederation>>={'AFC.elite':'AFC','CAF.cl':'CAF','CONM.lib':'CONMEBOL','CCAF.cc':'CONCACAF','OFC.pro':'OFC'}
const pairs=(ids:string[])=>ids.filter((_,i)=>i%2===0).map((id,i)=>[id,ids[2*i+1]])
const idsOf=(rows:RecordGame[])=>[...new Set(rows.flatMap(([,h,a])=>[h,a]))]
const label=(i:number)=>'Group '+String.fromCharCode(65+i)
const best=(a:Row,b:Row)=>b.points-a.points||b.gd-a.gd||b.gf-a.gf||a.club.localeCompare(b.club)
const adjacent=(groups:string[][])=>groups.map((g,i)=>[groups[i^1][1],g[0]])
const split=(ids:string[],size:number)=>Array.from({length:ids.length/size},(_,i)=>ids.slice(size*i,size*(i+1)))
const byRegion=(groups:string[][])=>groups.map(g=>g.slice(0,4).map((id,i)=>[g[7-i],id])).flat()

// An I3 plan belongs to one cup and finishing year. Resolved domestic editions
// take precedence over a sampled complete pool. Never sample a pending table.
export type Access=FutureAccessPlan & {
 competition:Cup; affiliations?:Record<string,Confederation>; excluded?:string[]; licensed?:string[]
 domestic?:Record<string,DomesticLink>
}
// Build only the domestic part of a future access plan. This does not
// establish quotas, license eligibility or any other association's routes.
export function reviewedDomesticPool(start:Start,competition:string,edition:string,result:DomesticResult,id=competition+'/'+edition){
 const cup=competition==='USA.Cup'||competition==='CAN.Cup'?northAmericanCupPack(start,competition):undefined
 if(cup){
   if(result!=='champion'&&result!=='cup-qualifiers')return
   const members=Object.keys(cup.clubs)
   const pool:EligiblePool={id,kind:'cup',association:competition.split('.')[0],members,expected:members.length,source:cup.source,complete:true}
   return {pool,link:{competition,season:edition,result}}
 }
 const anchor=expansionPack(start,competition)
 if(!anchor)return
 const members=Object.keys(anchor.clubs)
 const pool:EligiblePool={id,kind:'league',association:competition==='USA.1'?undefined:competition.split('.')[0],members,expected:members.length,
   source:JSON.stringify(anchor.rules.sources),complete:true}
 const link:NonNullable<Access['domestic']>[string]={competition,season:edition,result,membership:'rolling-edition'}
 return {pool,link}
}
export function resolveContinentalAccess(cal:Calendar,p:Pack,plan:Access){
 const affiliations={...plan.affiliations,...p.global!.confederations}
 const higher:Partial<Record<Cup,Cup[]>>={'AFC.two':['AFC.elite'],'AFC.challenge':['AFC.elite','AFC.two'],'CAF.cc':['CAF.cl'],'CONM.sud':['CONM.lib']}
 const allocated=cal.editions.filter(e=>e.season===season(plan.competition,plan.year)&&higher[plan.competition]?.some(c=>c===e.competition))

 const pools=[]
 for(const pool of plan.pools){
   const link=plan.domestic?.[pool.id]
   if(!link){pools.push(pool);continue}
   const source=cal.editions.find(e=>e.competition===link.competition&&e.season===link.season)
   const apertura=link.result==='apertura'&&source?.competition==='MEX.1'
   if(!source||source.deferred||(!source.complete&&!(apertura&&source.periodChampions?.opening)))return
   if(northAmericanCupRule(link.competition)){
     // Neither the USL Cup nor an incomplete/unlicensed domestic source
     // can create a Champions Cup place. Frozen cup fields are exact.
     if(!['USA.Cup','CAN.Cup'].includes(link.competition)||plan.competition!=='CCAF.cc'||plan.confederation!=='CONCACAF'||
       link.membership||!['champion','cup-qualifiers'].includes(link.result)||pool.kind!=='cup'||!pool.complete||!pool.source||
       pool.association!==link.competition.split('.')[0]||Number(link.season)+1!==plan.year||
       !cal.input.settings[link.competition]||cal.input.settings[link.competition]==='database-only')return
     const anchor=northAmericanCupPack(cal.input.start,link.competition)!
     const sourcePack=cal.input.packs.find(p=>p.competition===link.competition)
     const members=Object.keys(anchor.clubs)
     if(!sourcePack||pool.expected!==members.length||pool.members.length!==members.length||new Set(pool.members).size!==members.length||
       Object.keys(source.clubs).length!==members.length||Object.keys(sourcePack.clubs).length!==members.length||
       !members.every(id=>pool.members.includes(id)&&source.clubs[id]?.association===pool.association&&sourcePack.clubs[id]?.association===pool.association&&
         cal.clubs[id]?.association===pool.association&&(!plan.affiliations?.[id]||plan.affiliations[id]===plan.confederation)&&(!affiliations[id]||affiliations[id]===plan.confederation))||
       source.fixtures.some(f=>f.counts&&(!f.score||f.date>=plan.year+'-01-01')))return
     const finals=source.fixtures.filter(f=>f.stage==='final'&&f.winner===source.champion)
     if(finals.length!==1||!source.champion||!members.includes(source.champion))return
     const runner=finals[0].home===source.champion?finals[0].away:finals[0].home
     if(!members.includes(runner)||runner===source.champion)return
     const order=link.result==='cup-qualifiers'?[source.champion,runner]:[source.champion]
     for(const id of members)affiliations[id]=plan.confederation
     pools.push({...pool,members:order,expected:order.length,settledOrder:order})
     continue
   }
   // A new cup with an incomplete or unsettled qualifying path must not
   // fall through to the generic champion resolver.
   if(['NGA.Cup','MAR.Cup','ANG.Cup','TAN.Cup'].includes(link.competition))return
   if(['EGY.Cup','GHA.Cup','ALG.Cup','RSA.Cup','TUN.Cup'].includes(link.competition)){
     const host=link.competition.split('.')[0]
     const rsa=host==='RSA',tun=host==='TUN',newCup=rsa||tun
     const opening=source.season==='2025-26',july=cal.input.start==='2026-07-01'
     const packet=cal.regulation(link.competition,source.season)?.registryField
     const declared=packet?.source?.trim()&&/^\d{4}-\d\d-\d\d$/.test(packet.knownBy)&&Number.isFinite(Date.parse(packet.knownBy))&&new Date(packet.knownBy).toISOString().slice(0,10)===packet.knownBy&&packet.knownBy<=cal.input.start?packet.groups.flat():[]
     const field=rsa?(july&&opening?[...new Set(cafNational160.RSA.flatMap(g=>[g.home,g.away]))]:declared):
       tun?(opening?(july?[...new Set(tunisia160.archive.flatMap(g=>[g.home,g.away]))]:
         [...tunisia160.openingProfessional.flat(),...tunisia160.openingAmateur.flat(),tunisia160.openingBye,...tunisia160.openingTop]):
         [...declared,...Object.keys(cal.editions.find(e=>e.competition==='TUN.1'&&e.season===source.season)?.clubs??{})]):
       host==='ALG'?algeriaCupField():host==='GHA'?ghanaCupField():egyptCupField()
     const expected=rsa?32:tun?(opening?(july?32:113):115):field.length
     const cutoff=(plan.year-1)+'-07-01'
     if(plan.confederation!=='CAF'||plan.competition!=='CAF.cc'||pool.kind!=='cup'||pool.association!==host||
        link.membership||link.result!=='champion'||!cal.input.settings[link.competition]||cal.input.settings[link.competition]==='database-only'||(newCup?source.season!==season(plan.competition,plan.year-1):!opening)||field.length!==expected||new Set(field).size!==expected||
        Number(link.season.slice(0,4))+1>=plan.year||!settledCup(source,cutoff,expected)||
        pool.expected!==expected||pool.members.length!==expected||!field.every(id=>source.clubs[id])||
        new Set(pool.members).size!==expected||!pool.members.every(id=>source.clubs[id]&&cal.clubs[id]?.association===host&&
          (!affiliations[id]||affiliations[id]==='CAF')))return
     for(const id of pool.members)affiliations[id]='CAF'
   }
   if(link.membership==='rolling-edition'){
     const order=rollingOrder(cal,plan,pool,link,affiliations)
     if(!order)return
     pools.push(order)
     continue
   }
   if(link.result==='pool'||link.competition==='USA.1'||['shield','conference-winner','mls-qualifiers','cup-qualifiers'].includes(link.result))return
   if(apertura){
     const cutoff=season(plan.competition,plan.year).length===4?plan.year+'-01-01':(plan.year-1)+'-07-01'
     if(Number(link.season.slice(0,4))>=plan.year||source.fixtures.some(f=>f.counts&&f.stage?.startsWith('opening')&&f.date>=cutoff))return
   }
   const champion=domesticChampion(source,link.result)
   const order=link.result==='table'?source.table?.map(r=>r.club):champion?[champion]:undefined
   if(!order?.length||!order.every(id=>pool.members.includes(id)))return
   if(link.result==='table'&&order.length!==pool.expected)return
   pools.push({...pool,members:order,expected:order.length,settledOrder:order})
 }
 const blocked=new Set(plan.excluded)
 for(const e of allocated)for(const id of Object.keys(e.clubs))blocked.add(id)
 const allowed=plan.licensed&&new Set(plan.licensed)
 const result=futureAccess({...plan,pools},cal.clubs,affiliations,cal.input.seed,
   id=>!blocked.has(id)&&(!allowed||allowed.has(id))&&(plan.competition==='OFC.pro'||affiliations[id]===plan.confederation))
 if(result.complete)return result.entries
}

class Event {
 e:Edition
 region:Confederation
 constructor(readonly cal:Calendar,readonly code:Cup,readonly y:number,readonly updated=false){
   this.e=cal.open(code,cups[code][0],season(code,y),[])
   this.region=conf[code.split('.')[0]]
 }
 pending(reason:string){this.e.deferred=true;warning(this.e,reason)}
 date(md:string){return (this.y-Number(['CAF','AFC'].includes(this.region)&&md>='07'))+'-'+md}
 draw(ids:string[],key:string){return shuffle(ids.slice().sort(),this.cal.input.seed,this.code+'/'+this.y+'/'+key)}
 register(ids:string[]){for(const id of unique(ids,this.code))this.cal.add(this.e,id)}
 finish(id:string){this.e.champion=id;this.e.complete=true}
 round(stage:string,draw:string[][],md:string,legs=2,neutral=false,dates?:{0:string}[]){
   const field=unique(draw.flat(),stage)
   check(field.length===2*draw.length&&field.length>0&&field.every(Boolean),'Invalid '+stage)
   const direct=this.region==='CAF'||this.region==='CONMEBOL'&&stage!=='final'
   const away=legs===2&&(this.region==='CAF'||this.region==='CONCACAF')
   const ties=draw.map(([a,b],i)=>this.cal.tie(this.e,stage,a,b,dates?.[i*legs][0]??this.date(md),legs,neutral,
     stage+'.'+(i+1),dates?.[i*legs+1]?.[0]&&legs===2?dates[i*legs+1][0]:undefined,direct,undefined,false,away))
   if(ties.every(t=>!!t))return {win:ties.map(t=>t!.winner),lose:ties.map(t=>t!.loser)}
 }
 final(field:string[],md:string,legs=1,neutral=true){
   const r=this.round('final',[field],md,legs,neutral)
   if(r)this.finish(r.win[0])
 }
 archive(stage:string,rows:RecordGame[]){
   for(const [date,home,away,hg,ag,kicks] of rows){
     check(hg!==undefined&&ag!==undefined&&date<this.cal.input.start,'Missing historical score')
     const knockout=!/^(Group |West$|East$|Circuit$|Challengers$|Leaders$|Qualifying$)/.test(stage)
     const first=knockout?this.e.fixtures.find(f=>f.stage===stage&&f.home===away&&f.away===home):undefined
     const returnGame=rows.some(r=>r[1]===away&&r[2]===home)
     const deciding=knockout&&(!returnGame||!!first)
     const tie=first?.tie??stage+'.'+(this.e.fixtures.length+1)
     const margin=hg-ag+(first?.score?first.score.ag-first.score.hg:0)
     const awayMargin=first?.score&&(this.region==='CAF'||this.region==='CONCACAF')?first.score.ag-ag:0
     const decision=margin||awayMargin||(kicks?kicks[0]-kicks[1]:0)
     const winner=deciding&&decision?(decision>0?home:away):undefined
     this.cal.game(this.e,{date,stage,home,away,source:'historical',score:{hg,ag,...(kicks?{kicks}:{})},
       ...(knockout?{tie,leg:first?2:1,deciding,...(winner?{winner}:{}),...(first?{firstLeg:first.id}:{})}:{})},first,true)
   }
 }
 table(stage:string,ids:string[],carried:Row[]=[]){
   const rules:Ranking={order:this.region==='CAF'?['headPoints','headGd','headAwayGoals','gd','gf','awayGoals']:
     this.region==='CONMEBOL'||this.region==='AFC'&&this.code!=='AFC.elite'?['headPoints','headGd','headGoals','gd','gf','discipline']:
     this.code==='AFC.elite'?['gd','gf','won','discipline']:['gd','gf','headPoints','headGd','headGoals','discipline']}
   const rows=standings(ids,this.e.fixtures.filter(f=>f.stage===stage),{},rules,this.cal.input.seed,this.code+this.y+stage,carried)
   ;(this.e.phaseTables??={})[stage]=rows
   return rows
 }
 groupDate(md:string,gap:number,group:number,round:number){
   if(this.updated){
     if(this.region==='CONMEBOL')return day(this.date(md),[0,7,21,28,42,49][round])
     if(this.region==='CAF')return this.date(['11-27','12-04','12-18','01-08','01-15','01-22'][round])
     if(this.code==='AFC.two'){
       const dates=group<4?['09-15','10-13','10-27','11-03','11-24','12-08']:['09-16','10-14','10-28','11-04','11-25','12-02']
       return this.date(dates[round])
     }
     if(this.code==='AFC.challenge')return day(this.date(group<3?'10-17':'10-18'),round*3)
   }
   return day(this.date(md),round*gap)
 }
 groups(groups:string[][],md:string,legs=2,gap=7,offset=0){
   this.register(groups.flat())
   this.e.splits=groups
   const result=groups.map((g,i)=>{
     const stage=label(i+offset)
     roundRobin(g,legs).forEach((r,j)=>r.forEach(pair=>this.cal.game(this.e,{...pair,stage,date:this.groupDate(md,gap,i,j),round:j+1,neutral:this.region==='OFC'||this.code==='AFC.challenge'})))
     return this.table(stage,g).map(r=>r.club)
   })
   if(this.e.fixtures.every(f=>f.score))return result
 }
 recorded(rows:RecordGame[],size=4){
   // Group membership follows the published opponent graph, never final rank.
   const field=idsOf(rows)
   const groups:string[][]=[]
   for(const id of field){
     if(groups.some(g=>g.includes(id)))continue
     const group=idsOf(rows.filter(r=>r[1]===id||r[2]===id))
     groups.push(group)
   }
   this.e.splits=groups
   const tables=groups.map((g,i)=>{
     check(g.length<=size,'Invalid published group')
     const stage=label(i)
     for(const row of rows.filter(r=>g.includes(r[1]))){
       const [date,home,away,hg]=row
       if(hg!==undefined)this.archive(stage,[row])
       else this.cal.game(this.e,{stage,date,home,away,neutral:this.region==='OFC',publishedPairing:true},undefined,true)
     }
     return this.table(stage,g).map(r=>r.club)
   })
   if(this.e.fixtures.every(f=>f.score))return tables
 }
 // Each column is a pot. Retry the complete draw if a late association
 // constraint blocks placement. Phase-three winners may share an association.
 pots(field:string[],count:number,exempt:string[]=[]){
   check(field.length===4*count,'Incomplete group draw')
   for(let attempt=0;attempt<128;attempt++){
     const groups=Array.from({length:count},()=>[] as string[])
     const assigned=split(field,count).every((pot,i)=>{
       const order=this.draw(pot,'pot/'+i+'/'+attempt)
       const place=(index:number):boolean=>{
         if(index===order.length)return true
         const id=order[index]
         for(const g of groups){
           if(g.length!==i||!exempt.includes(id)&&g.some(x=>this.cal.clubs[x].association===this.cal.clubs[id].association))continue
           g.push(id);if(place(index+1))return true;g.pop()
         }
         return false
       }
       return place(0)
     })
     if(assigned)return groups
   }
   this.pending('No legal group draw for the supplied seeding pots.')
 }
}

type Links={elite?:string[][];two?:string[][];drop?:string[];third?:string[];central?:string[];caribbean?:string[]}
function south(t:Event,p:Pack,links:Links,stage:(s:string)=>string[],opening:boolean,ranking?:Record<string,number>){
 const next=t.y===2027||t.y>2027&&!!p.continental?.pathways||t.y===2028&&!!p.continental?.rollover
 const seed=(ids:string[])=>ranking?ids.slice().sort((a,b)=>(ranking[a]??999)-(ranking[b]??999)||a.localeCompare(b)):ids
 const groupsStart=next?'04-06':'04-07'
 const lib=t.code==='CONM.lib',july=opening&&p.start==='2026-07-01'
 const data=p.continental!, games=data.games
 let groups:string[][]|undefined
 if(july){
   const prelim=lib?games.lk:games.sk
   if(lib){
     t.archive('Phase 1',prelim.slice(0,6));t.archive('Phase 2',prelim.slice(6,22));t.archive('Phase 3',prelim.slice(22))
   }else t.archive('First stage',prelim)
   groups=t.recorded(lib?games.lg:games.sg)
 }else if(lib){
   const direct=stage('group_stage_direct'),first=stage('phase_1'),second=stage('phase_2')
   if(direct.length!==28||first.length!==6||second.length!==13)return t.pending('Awaiting 28 direct, 13 second and six first-stage entrants.')
   t.register([...direct,...first,...second])
   const seeded=seed(first)
   const phase1=ranking?t.draw(seeded.slice(3),'phase1').map((id,i)=>[id,seeded[i]]):pairs(first)
   const r1=t.round('Phase 1',opening?games.lk.filter((_,i)=>!(i%2)).map(([,h,a])=>[h,a]):phase1,next?'02-02':'02-03',2,false,opening?games.lk:undefined)
   if(!r1)return
   let phase2=pairs([...second,...r1.win])
   if(ranking){
     const pot=seed(second)
     for(let i=0;i<256;i++){
       phase2=t.draw([...pot.slice(8),...r1.win],'phase2/'+i).map((id,j)=>[id,pot[j]])
       if(phase2.every(([a,b])=>r1.win.includes(a)||t.cal.clubs[a].association!==t.cal.clubs[b].association))break
       if(i===255)return t.pending('No legal second-stage draw.')
     }
   }
   const r2=t.round('Phase 2',opening?[
     [r1.win[1],second[9]],[r1.win[0],second[6]],[r1.win[2],second[10]],[second[8],second[0]],
     [second[1],second[2]],[second[12],second[5]],[second[4],second[3]],[second[11],second[7]]
   ]:phase2,next?'02-16':'02-17')
   if(!r2)return
   const r3=t.round('Phase 3',[0,1,2,3].map(i=>[r2.win[i],r2.win[7-i]]),next?'03-02':'03-03')
   if(!r3)return
   links.drop=r3.lose
   const ordered=ranking?[...direct.slice(0,2),...seed(direct.slice(2))]:direct
   const draw=t.pots([...ordered,...r3.win],8,r3.win)
   if(draw)groups=t.groups(draw,groupsStart,2,10)
 }else{
   const direct=opening?data.field:stage('direct')
   const first=opening?games.sk.map(([,a,b])=>[a,b]):pairs(stage('first'))
   if(first.length!==16||direct.length!==12)return t.pending('Awaiting domestic Sudamericana places.')
   if(ranking)for(let i=0;i<first.length;i+=2){
     const national=t.draw([...first[i],...first[i+1]],'national/'+i)
     first.splice(i,2,...pairs(national))
   }
   t.register([...direct,...first.flat()])
   const r=t.round('First stage',first,next?'02-23':'03-03',next?2:1,false,opening?games.sk:undefined)
   if(!r)return
   if(!links.drop)return t.pending('Awaiting Libertadores third-stage results.')
   const draw=t.pots([...seed([...direct,...r.win]),...links.drop],8,links.drop)
   if(draw)groups=t.groups(draw,groupsStart,2,10)
 }
 if(!groups)return
 const winners=groups.map(g=>g[0]),runners=groups.map(g=>g[1])
 let draw:string[][]
 if(lib){
   links.third=Object.values(t.e.phaseTables!).map(g=>g[2]).sort(best).map(r=>r.club)
   draw=july?pairs(data.field):t.draw(runners,'R16').map((id,i)=>[id,winners[i]])
 }else{
   if(!links.third)return t.pending('Awaiting Libertadores third places.')
   const seeded=Object.values(t.e.phaseTables!).map(g=>g[1]).sort(best)
   const po=t.round('Knockout play-offs',july?pairs(data.field.slice(12)):links.third.map((id,i)=>[id,seeded[7-i].club]),next?'07-20':'07-21')
   if(!po)return
   draw=july?[3,0,7,1,6,4,5,2].map((j,i)=>[po.win[j],winners[[3,2,0,1,4,5,7,6][i]]]):t.draw(po.win,'R16').map((id,i)=>[id,winners[i]])
 }
 const r=t.round('R16',draw,next?'08-10':'08-11')
 if(!r)return
 const q=t.round('QF',pairs(r.win),next?'09-07':'09-08')
 if(!q)return
 const semis=july?[[q.win[0],q.win[3]],[q.win[1],q.win[2]]]:pairs(q.win)
 const sf=t.round('SF',semis,next?'10-12':'10-13')
 if(sf)t.final(sf.win,next?(lib?'11-27':'11-20'):lib?'11-28':'11-21')
}

function north(t:Event,p:Pack,links:Links,previous:Links,stage:(s:string)=>string[],opening:boolean){
 const {games,field}=p.continental!
 if(t.code==='CCAF.cc'){
   const next=t.y===2027||t.y>2027&&!!p.continental?.pathways
   const byes=stage('round_of_16'),first=stage('round_one')
   if(!opening){
     for(const region of [previous.central,previous.caribbean]){
       if(!region)return t.pending('Awaiting prior regional cup qualifiers.')
       byes.push(region[0]);first.push(...region.slice(1))
     }
   }
   if(byes.length!==5||first.length!==22)return t.pending('Awaiting Champions Cup places and byes.')
   t.register([...first,...byes])
   if(next&&p.continental?.north&&!p.continental.access?.some(a=>a.year===t.y&&a.competition===t.code)){
     // Project ranking pots using the pinned opening prior, with seeded lots
     // for ties. Never use changing Elo to redraw an already played stage.
     const rank=(ids:string[])=>t.draw(ids,'pots').sort((a,b)=>(p.clubs[b]?.estimate??1450)-(p.clubs[a]?.estimate??1450))
     const seeds=rank(first)
     first.splice(0,22,...t.draw(seeds.slice(0,11),'seeded'),...seeds.slice(11))
     byes.splice(0,5,...rank(byes))
   }
   const draw=opening?games.nc.filter((_,i)=>!(i%2)).map(([,a,b])=>[a,b]):t.draw(first.slice(11),'R1').map((a,i)=>[a,first[i]])
   const r=t.round('Round one',draw,next?'02-02':'02-03',2,false,opening?games.nc:undefined)
   if(!r)return
   const b=opening?[byes[0],byes[3],byes[2],byes[4],byes[1]]:byes,w=r.win
   const r16=t.round('R16',[[w[0],b[0]],[w[1],b[1]],[w[3],w[2]],[w[4],b[2]],[w[5],b[3]],[w[7],w[6]],[w[9],w[10]],[w[8],b[4]]],next?'03-09':'03-10')
   if(!r16)return
   const q=t.round('QF',pairs(r16.win),next?'04-06':'04-07')
   if(!q)return
   const sf=t.round('SF',pairs(q.win),next?'04-27':'04-28')
   if(sf)t.final(sf.win,next?'06-05':'05-30',1,false)
   return
 }
 const central=t.code==='CCAF.central'
 let teams=opening&&field.length?field.slice():stage('group')
 const projected=!teams.length&&(opening?p.continental!.january:
   p.continental!.pathways&&(p.continental!.regionalPools??p.continental!.january))
 if(projected){
   let jamaica:string[]|undefined
   if(!opening&&!central&&t.cal.input.packs.some(p=>p.competition==='JAM.1')&&t.cal.input.settings['JAM.1']!=='database-only'){
     const label=(t.y-1)+'-'+String(t.y).slice(-2)
     const league=t.cal.editions.find(e=>e.competition==='JAM.1'&&e.season===label)
     const final=league?.fixtures.find(f=>f.stage==='title-final')
     if(!league?.complete||league.deferred||!league.champion||!final||!league.table)return t.pending('Awaiting JAM.1/'+label)
     jamaica=[...new Set([league.champion,final.home,final.away,...league.table.map(r=>r.club)])]
     warning(t.e,'JAM.1/'+label+' finalists and next league place. Provisional allocation.')
   }
   const performance=central&&!opening&&p.continental!.centralPerformance
   const prior=performance?t.cal.editions.find(e=>e.competition===t.code&&e.season===String(t.y-1)):undefined
   const extras=prior?centralPerformance(prior):undefined
   if(performance&&!extras)return t.pending('Awaiting previous Central American Cup performance berths.')
   if(extras)warning(t.e,'Provisional performance berths: '+extras.join(', ')+'. Previous regional finalists and distinct-association fallback.')
   teams=regionalProjection(projected,central,t.cal.clubs,t.cal.input.seed,t.y,jamaica,extras)
   if(!opening)t.e.globalQualification=teams.map((club,i)=>({
     club,confederation:t.region,status:'simulated',knownBy:t.cal.input.date,route:central||i<8?'group':'Shield',
     source:jamaica?.includes(club)?'JAM.1/'+(t.y-1)+'-'+String(t.y).slice(-2)+' provisional allocation':extras?.includes(t.cal.clubs[club].association)?'Projected regional pool; association performance allocation':'Projected regional pool'
   }))
   warning(t.e,opening?'January projection. Unresolved domestic places use seeded background results. Draw and seeding are provisional.':'Provisional 2026 regional format. Unloaded domestic routes, seeding and draw are projected.')
 }
 if((opening||projected)&&!central&&teams.length===30){
   const sh=teams.splice(8)
   const r=t.round('Shield first round',pairs(sh.slice(0,12)),'07-23',1,true)
   if(!r)return
   const w=r.win
   const r16=t.round('Shield R16',[[sh[12],sh[21]],[sh[19],sh[20]],[sh[16],w[1]],[sh[15],w[2]],[sh[13],w[4]],[sh[17],w[0]],[sh[18],w[3]],[sh[14],w[5]]],'07-26',1,true)
   if(!r16)return
   const q=t.round('Shield QF',pairs(r16.win),'07-28',1,true)
   if(!q)return
   const sf=t.round('Shield SF',pairs(q.win),'07-31',1,true)
   if(!sf)return
   const f=t.round('Shield final',[sf.win],'08-02',1,true)
   if(!f)return
   teams.splice(4,0,f.lose[0]);teams.push(f.win[0])
 }
 if(teams.length!==(central?20:10))return t.pending('Awaiting domestic and regional nominations for the group draw.')
 const groups=t.groups(split(teams,5),central?'07-28':'08-05',1,7)
 if(!groups)return
 if(central){
   const tables=Object.values(t.e.phaseTables!)
   const order=(i:number)=>tables.map(g=>g[i]).sort(best).map(row=>row.club)
   const runners=order(1).reverse()
   const q=t.round('QF',order(0).map((id,i)=>[runners[i],id]),'09-22')
   if(!q)return
   const play=t.round('Play-in',pairs(q.lose),'10-20')
   const sf=t.round('SF',pairs(q.win),'10-20')
   if(!sf||!play)return
   t.final(sf.win,'11-24',2,false)
   if(t.e.champion)links.central=[t.e.champion,...q.win.filter(id=>id!==t.e.champion),...play.win]
 }else{
   const sf=t.round('SF',adjacent(groups),'10-13')
   if(!sf)return
   const third=t.round('Third place',[sf.lose],'11-25')
   t.final(sf.win,'11-25',2,false)
   if(t.e.champion&&third)links.caribbean=[t.e.champion,...sf.win.filter(id=>id!==t.e.champion),third.win[0]]
 }
}

// Keep the shared eight-round home/away pattern. Assign clubs of each
// association together to positions which never meet in the pattern.
function eliteDraw(t:Event,clubs:string[],zone:string){
 const slots=clubs.map((_,i)=>String(i))
 const rounds=leaguePhase(slots,8,t.cal.input.seed,t.code+t.y+zone)
 const blocked=slots.map(()=>new Set<string>())
 for(const {home,away} of rounds.flat()){
   blocked[+home].add(away);blocked[+away].add(home)
 }
 const associations=new Map<string,string[]>()
 for(const id of t.draw(clubs,zone)){
   const key=t.cal.clubs[id].association
   if(!associations.has(key))associations.set(key,[])
   associations.get(key)!.push(id)
 }
 const groups=[...associations.values()].sort((a,b)=>b.length-a.length)
 const assigned=new Map<string,string>()
 function place(i:number,j=0,chosen:string[]=[]):boolean{
   if(i===groups.length)return true
   if(chosen.length===groups[i].length)return place(i+1)
   for(let k=j;k<slots.length;k++){
     const slot=slots[k]
     if(assigned.has(slot)||chosen.some(other=>blocked[k].has(other)))continue
     assigned.set(slot,groups[i][chosen.length])
     if(place(i,k+1,[...chosen,slot]))return true
     assigned.delete(slot)
   }
   return false
 }
 if(!place(0)){
   // Keep associations intact on either side of an 8 x 8 round robin.
   // Each offset gives eight distinct ties, alternating the hosts.
   for(let mask=1;mask<2**groups.length;mask+=2){
     const a=groups.filter((_,i)=>mask&(1<<i)).flat()
     if(a.length!==8)continue
     const b=groups.filter((_,i)=>!(mask&(1<<i))).flat()
     return a.map((_,r)=>a.map((club,i)=>{
       const other=b[(i+r)%8]
       return r%2?{home:other,away:club}:{home:club,away:other}
     }))
   }
   return
 }
 return rounds.map(round=>round.map(({home,away})=>({home:assigned.get(home)!,away:assigned.get(away)!})))
}

function asiaAfrica(t:Event,p:Pack,links:Links,stage:(s:string)=>string[],opening:boolean){
 const games=p.continental!.games
 const calendar=t.updated
 if(t.region==='CAF'){
   let groups:string[][]|undefined
   if(opening)groups=t.recorded(t.code==='CAF.cl'?games.cl:games.conf)
   else{
     const first=stage('preliminary'),second=stage('second')
     let qualified=stage('group')
     t.register([...first,...second,...qualified])
     if(first.length){
       if(first.length%2||first.length/2+second.length!==32)return t.pending('Incomplete CAF preliminary draw.')
       const q=t.round('First preliminary',pairs(first),calendar?'09-04':'09-11')
       if(!q)return
       second.push(...q.win)
     }
     if(second.length===32){
       const q=t.round('Second preliminary',pairs(second),'10-16')
       if(!q)return
       qualified=q.win
     }
     if(qualified.length!==16)return t.pending('Awaiting 16 CAF group places.')
     const draw=t.pots(qualified,4)
     if(draw)groups=t.groups(draw,'11-20',2,15)
   }
   if(!groups)return
   const order=t.draw(['1','2','3'],'QF')
   const q=t.round('QF',groups.map((g,i)=>[g[1],groups[(i+Number(order[0]))%4][0]]),calendar?'02-26':'03-13')
   if(!q)return
   const sf=t.round('SF',pairs(q.win),calendar?'04-09':'04-11')
   if(sf)t.final(sf.win,'05-16',2,false)
   return
 }
 const elite=t.code==='AFC.elite',two=t.code==='AFC.two'
 const windows=(west:string,east:string,count:number):[string][]=>Array.from({length:count*2},(_,i)=>{
   const dates=i<count?west:east
   return [t.date(dates.split('/')[i%2])]
 })
 const next=t.y===2027?p.continental!.next:undefined
 const regional=[stage('West'),stage('East')]
 if(next||stage('West preliminary').length||stage('East preliminary').length){
   const direct=elite?[14,14]:two?[12,13]:[5,3]
   const sizes=elite?[18,18]:two?[16,15]:[15,11]
   const drops:string[][]=[]
   let waiting=false
   for(const [i,zone] of ['West','East'].entries()){
     const offset=i?sizes[0]:0
     const field=next?.slice(offset,offset+sizes[i])
     const entrants=field?.slice(direct[i])??stage(zone+' preliminary')
     if(field)regional[i]=field.slice(0,direct[i])
     t.register(regional[i])
     const first=stage(zone+' first qualifying')
     if(first.length){
       t.register([...first,...entrants])
       const qualifier=t.round(zone+' first qualifying',pairs(first),'08-04',1)
       if(!qualifier){waiting=true;continue}
       entrants.push(...qualifier.win)
     }
     if(entrants.length%2||field&&entrants.length!==sizes[i]-direct[i])return t.pending('Missing '+zone+' preliminary entrants.')
     const play=entrants.length?t.round(zone+' preliminary',pairs(entrants),two?'08-12':'08-11',1):{win:[],lose:[]}
     if(!play){waiting=true;continue}
     drops.push(play.lose)
     const incoming=elite?[]:two?links.elite?.[i]:links.two?.[i]
     if(!incoming){waiting=true;continue}
     regional[i].push(...incoming,...play.win)
   }
   if(drops.length===2){
     if(elite)links.elite=drops
     if(two)links.two=drops
     if(elite||two)for(const club of drops.flat())t.e.movements.push({kind:'qualification',club,target:elite?'AFC.two':'AFC.challenge',entry:'Group stage'})
   }
   if(waiting){if(t.e.fixtures.every(f=>f.score))t.pending('Awaiting preliminary results in the higher AFC competition.');return}
 }
 let eight:string[]
 if(elite){
   const zones:string[][]=[]
   for(const [i,zone] of ['West','East'].entries()){
     const rows=opening?games.elite.slice(i*48,(i+1)*48):[]
     const clubs=opening?idsOf(rows):regional[i]
     if(clubs.length!==(opening?12:16))return t.pending('Awaiting licensed AFC regional field.')
     if(opening)for(const row of rows){
       const [date,home,away,hg]=row
       if(hg!==undefined)t.archive(zone,[row])
       else t.cal.game(t.e,{stage:zone,date,home,away,publishedPairing:true},undefined,true)
     }
     else {
       const draw=eliteDraw(t,clubs,zone)
       if(!draw)return t.pending('No legal regional league draw.')
       const dates=calendar&&i===1?['09-15','10-13','10-27','11-03','11-24','12-01','02-09','02-16']:
         ['09-14','10-12','10-26','11-02','11-23','12-07','02-08','02-15']
       draw.forEach((r,j)=>r.forEach(pair=>
         t.cal.game(t.e,{...pair,stage:zone,round:j+1,date:t.date(dates[j])})))
     }
     zones.push(t.table(zone,clubs).map(r=>r.club))
   }
   if(t.e.fixtures.some(f=>!f.score))return
   const r=t.round('R16',byRegion(zones),'03-03')
   if(!r)return
   eight=t.draw(r.win,'finals')
 }else{
   let groups:string[][]|undefined
   if(opening)groups=t.recorded(two?games.ag:games.hg)
   else{
     const [west,east]=regional
     if(west.length!==(two?16:12)||east.length!==(two?16:8))return t.pending('Awaiting AFC regional nominations.')
     const w=t.pots(west,west.length/4),e=t.pots(east,east.length/4)
     if(w&&e)groups=t.groups([...w,...e],two?'09-16':'10-25',two?2:1,two?18:3)
   }
   if(!groups)return
   if(two){
     const draw=opening?games.ak.filter((_,i)=>!(i%2)).map(([,a,b])=>[a,b]):adjacent(groups)
     const r=t.round('R16',draw,'02-10',2,false,opening?games.ak:calendar?windows('02-09/02-16','02-10/02-17',8):undefined)
     if(!r)return
     eight=opening?[0,2,3,1,4,7,6,5].map(i=>r.win[i]):r.win
   }else{
     const second=Object.values(t.e.phaseTables!).slice(0,3).map(g=>g[1]).sort(best)[0].club
     const west=groups.slice(0,3).map(g=>g[0])
     const idx=groups.findIndex(g=>g[1]===second)
     eight=[second,west[(idx+1)%3],west[(idx+2)%3],west[idx],...adjacent(groups.slice(3)).flat()]
   }
 }
 const quarter=calendar&&!elite?two?windows('03-02/03-16','03-10/03-17',4):windows('03-03/03-17','03-11/03-18',4):undefined
 const q=t.round('QF',pairs(eight),elite?(calendar?'04-23':'04-16'):'03-04',elite?1:2,elite,quarter)
 if(!q)return
 const semi=calendar&&!elite?two?windows('04-06/04-13','04-07/04-14',2):windows('04-07/04-14','04-08/04-15',2):undefined
 const sf=t.round('SF',pairs(q.win),elite?(calendar?'04-27':'04-20'):'04-08',elite?1:2,elite,semi)
 if(sf)t.final(sf.win,calendar?(elite?'05-01':two?'05-15':'05-08'):elite?'04-25':'05-16',1,elite)
}

function oceania(t:Event,p:Pack,stage:(s:string)=>string[],opening:boolean){
 if(t.code==='OFC.cl'){
   const teams=opening&&p.continental!.field.length?p.continental!.field.slice():stage('group')
   if(opening){
     t.register(teams)
     const qualifying=p.continental!.qualifying!
     for(const row of qualifying){
       const [date,home,away,hg]=row
       if(hg!==undefined)t.archive('Qualifying',[row])
       else t.cal.game(t.e,{date,home,away,stage:'Qualifying',neutral:true,publishedPairing:true},undefined,true)
     }
     const ranked=t.table('Qualifying',idsOf(qualifying))
     if(t.e.fixtures.some(f=>!f.score))return
     if(teams.length===7){
       teams.push(ranked[0].club)
       teams.splice(0,8,...t.draw(teams,'February group draw'))
     }
     if(!teams.length){
       t.register([ranked[0].club])
       return t.pending('Qualifying winner decided. Awaiting the seven national qualifiers.')
     }
     check(teams.includes(ranked[0].club),'OFC qualifying winner missing from field')
   }
   const next=t.y===2027
   const preliminary=stage('qualifying')
   if(!opening)t.register([...teams,...preliminary])
   if(preliminary.length>=2){
     const q=t.groups([preliminary],next?'02-06':'01-31',1,3,2)
     if(!q)return
     teams.push(q[0][0])
     teams.splice(0,teams.length,...t.draw(teams,'national group draw'))
   }
   if(teams.length!==8)return t.pending('Awaiting national playoff and qualifying tournament winners.')
   const groups=opening&&p.continental!.games.ofc?t.recorded(p.continental!.games.ofc):t.groups(split(teams,4),next?'08-29':'08-09',1,3)
   if(!groups)return
   const sf=t.round('SF',adjacent(groups),next?'09-08':'08-19',1,true)
   if(sf)t.final(sf.win,next?'09-11':'08-22')
   return
 }
 const licensed=t.y===2027&&p.continental?.professional&&!p.continental.access?.some(a=>a.competition===t.code&&a.year===2027)
 const clubs=stage('league_stage')
 if(clubs.length!==8)return t.pending('Awaiting the eight licensed professional clubs.')
 if(opening||licensed){
   for(const [date,home,away] of licensed?pro2027:p.continental!.games.pro)
     t.cal.game(t.e,{date,home,away,stage:'Circuit',neutral:true,publishedPairing:true},undefined,true)
 }else roundRobin(clubs).forEach((r,i)=>r.forEach(pair=>t.cal.game(t.e,{...pair,stage:'Circuit',date:day(t.date('01-17'),i*6),round:i+1,neutral:true})))
 const table=t.table('Circuit',clubs)
 if(t.e.fixtures.some(f=>!f.score))return
 const ids=table.map(r=>r.club)
 let four:string[]
 if(opening){
   const splitTables=['Leaders','Challengers'].map((stage,i)=>{
     const rows=table.slice(i*4,i*4+4),group=rows.map(r=>r.club)
     roundRobin(group,1).forEach((r,j)=>r.forEach(pair=>t.cal.game(t.e,{...pair,stage,date:day(t.date(i?'05-07':'05-06'),j*3),neutral:true})))
     return t.table(stage,group,rows).map(r=>r.club)
   })
   if(t.e.fixtures.some(f=>!f.score))return
   const [a,b]=splitTables
   const po=t.round('SF play-off',[[a[3],b[0]]],'05-17',1,true)
   if(!po)return
   four=[a[0],po.win[0],a[1],a[2]]
 }else{
   const po=t.round('Play-offs',[[ids[4],ids[7]],[ids[5],ids[6]]],licensed?'05-25':'05-08',1,true)
   if(!po)return
   const q=t.round('QF',[[ids[3],po.win[0]],[ids[2],po.win[1]]],licensed?'05-29':'05-13',1,true)
   if(!q)return
   four=[ids[0],q.win[0],ids[1],q.win[1]]
 }
 const sf=t.round('SF',pairs(four),licensed?'06-02':'05-20',1,true)
 if(!sf)return
 t.final(sf.win,licensed?'06-06':'05-24')
 if(t.e.champion)return [t.e.champion,...sf.win,...four,...ids].find(id=>t.cal.clubs[id].association!=='AUS')
}

const records:Partial<Record<Cup,[string,string,string,number,number]>>={
 'AFC.elite':['elite','ek','afc_acle',12,16],'AFC.two':['ag','ak','',16,22],
 'AFC.challenge':['hg','hk','',0,6],'CAF.cl':['cl','ck','caf_cl',0,8],'CAF.cc':['conf','fk','',0,8],
 'CCAF.cc':['','nc','concacaf_cc',38,46],'CONM.rec':['','rec','',0,0],'OFC.pro':['','','ofc_pro',0,0]
}
const targets:Partial<Record<Cup,string>>={'CONM.lib':'conmebol_lib','CCAF.cc':'concacaf_cc','OFC.pro':'ofc_pro','AFC.elite':'afc_acle','CAF.cl':'caf_cl'}
function historical(t:Event,p:Pack,record:NonNullable<typeof records[Cup]>){
 const [groups,key,,q,sf]=record
 const games=p.continental!.games,rows=games[key]??[]
 if(groups==='elite'){
   for(const [i,zone] of ['West','East'].entries()){
     const matches=games.elite.slice(i*48,(i+1)*48)
     t.archive(zone,matches);t.table(zone,idsOf(matches))
   }
 }else if(groups)t.recorded(games[groups])
 if(key==='nc')t.archive('Round one',rows.slice(0,22))
 if(q)t.archive('R16',rows.slice(key==='nc'?22:0,q))
 const final=rows.length-(['CAF.cl','CAF.cc','CONM.rec'].includes(t.code)?2:1)
 t.archive('QF',rows.slice(q,sf));t.archive('SF',rows.slice(sf,final));t.archive('final',rows.slice(final))
 const id=p.global!.qualifications.find(r=>r.target_competition_id==='fifa_ic'&&r.target_edition==='2026'&&p.global!.confederations[r.club_id]===premier[t.code])?.club_id
 const winner=key==='hk'?rows.at(-1)?.[1]:premier[t.code]?id:rows.at(-1)?.[2]
 if(t.code==='OFC.pro'){
   t.register(p.global!.qualifications.filter(r=>r.target_competition_id==='ofc_pro'&&r.target_edition==='2026').map(r=>r.club_id))
   const matches=games.pro
   t.archive('Circuit',matches.slice(0,56))
   const base=t.table('Circuit',idsOf(matches))
   for(const [i,stage] of ['Leaders','Challengers'].entries()){
     const group=matches.slice(56+6*i,62+6*i),ids=idsOf(group)
     t.archive(stage,group)
     t.table(stage,ids,base.filter(r=>ids.includes(r.club)))
   }
   t.archive('SF play-off',matches.slice(68,69))
   t.archive('SF',matches.slice(69,71))
   t.archive('final',matches.slice(71))
 }
 check(winner&&t.e.clubs[winner],'Missing historical winner '+t.code)
 t.finish(winner)
}

export function continentalEvents(cal:Calendar,packs:Pack[]){
 const awards=new Map<number,Award[]>()
 const start=cal.input.start
 const last=Number(cal.input.date.slice(0,4))
 let previous:Links={}
 for(let y=2026;y<=last+1;y++){
   const links:Links={}
   for(const code of Object.keys(cups) as Cup[]){
     const p=packs.find(p=>p.competition===code)
     if(!p||!p.global||!p.continental)continue
     const label=season(code,y)
     if(y>2026&&cal.input.date<(label.length===4?y+'-01-01':(y-1)+'-07-01'))continue
     const t=new Event(cal,code,y,p.continental.calendar===y),opening=y===2026
     const archive=records[code]
     if(opening&&start==='2026-07-01'&&archive){historical(t,p,archive);continue}
     const pinned=p.continental.access?.find(a=>a.year===y&&a.competition===code&&a.confederation===t.region)
     const future=y>2026&&p.continental.pathways===2
     const repeat=future||y===2027||y===2028&&p.continental.rollover
     if(future&&!pinned&&y>=2028&&code!=='OFC.pro')warning(t.e,'Provisional future format. Earlier competition rules and dates are reused unless an edition-specific plan is available.')
     const scenario=!pinned&&repeat&&p.continental.south
     const northern=!pinned&&(future||y===2027)&&code==='CCAF.cc'&&p.continental.north
     if(northern)warning(t.e,'Projected North American access. Unsettled routes and cup places use top-flight pools. Regional qualifiers come from the two played cups.')
     const ocean=!pinned&&repeat&&code==='OFC.cl'&&p.continental.ocean
     if(ocean)warning(t.e,'Projected OFC access. Unloaded domestic pathways use frozen eligible pools. Professional licences are separate.')
     const regional=!pinned&&!opening&&(future||y<=2028)&&!(y===2027&&p.continental.next)&&p.continental.regional
     let plan=pinned
     if(regional){
       plan=regionalPlan(cal,regional,code,y)
       warning(t.e,'Projected access. Played domestic tables take priority. Missing cup and licensing decisions use frozen association pools. Seeding is provisional.')
     }
     if(ocean)plan=oceaniaPlan(cal,ocean,y)
     if(northern)plan=northPlan(cal,northern,y,future)
     if(scenario&&(code==='CONM.lib'||code==='CONM.sud'))plan=southPlan(cal,scenario,code,y)
     if(scenario)warning(t.e,'Projected access with 2027 quotas. League order substitutes for unresolved cups and split seasons. Unloaded leagues use frozen 2026 pools. Seeding uses December 2025 rankings.')
     const supplied=plan&&(!opening||!p.continental.field.length&&['CCAF.central','CCAF.caribbean','OFC.cl'].includes(code))
     let entries=supplied?resolveContinentalAccess(cal,p,plan!):opening?p.global.qualifications.filter(r=>r.target_competition_id===targets[code]&&['2026','2025/26'].includes(r.target_edition))
       .map(r=>({club:r.club_id,stage:r.entry_stage,source:r.source_ids})):y===2027&&p.continental.next||future&&!pinned&&(code==='CCAF.central'||code==='CCAF.caribbean')?[]:undefined
     if(regional&&entries){
       const feeder=code==='AFC.two'?'AFC.elite':code==='AFC.challenge'?'AFC.two':undefined
       const upstream=feeder&&cal.editions.find(e=>e.competition===feeder&&e.season===label)
       const drops=['West','East'].map(zone=>upstream?upstream.fixtures.filter(f=>f.stage===zone+' preliminary').length:0)
       entries=feeder&&(!upstream||upstream.deferred)?undefined:regionalDraw(cal,regional,code,y,entries,drops,future)
     }
     if(!pinned&&code==='OFC.pro'&&y===2027&&p.continental.professional&&cal.input.date>=confirmedPro2027){
       const roster=p.global.qualifications.filter(q=>q.target_competition_id===targets[code]&&q.target_edition==='2026'&&q.entry_stage==='league_stage')
       const registered=new Set(pro2027.flatMap(([,a,b])=>[a,b]))
       if(registered.size===8&&roster.length===8&&roster.every(q=>registered.has(q.club_id)))entries=roster.map(q=>({club:q.club_id,stage:'league_stage',source:'OFC 2027 approvals 2026-08-14 and participation confirmation 2026-10-06'}))
     }
     const stage=(s:string)=>entries?.filter(r=>r.stage===s).map(r=>r.club)??[]
     let representative:string|undefined
     if(code==='CONM.rec'){
       if(opening){
         const [,a,b]=p.continental.games.rec[0]
         t.final([a,b],'02-19',2,false)
       }else{
         const holders=['CONM.sud','CONM.lib'].map(c=>cal.editions.find(e=>e.season===String(y-1)&&e.competition===c)?.champion)
         if(holders.every(Boolean))t.final(holders as string[],'02-19',2,false)
         else t.pending('Awaiting both prior CONMEBOL champions.')
       }
     }else if(!entries)t.pending('Awaiting a complete edition-specific sporting access list.')
     else if(t.region==='CONMEBOL')south(t,p,links,stage,opening,scenario?scenario.ranking:undefined)
     else if(t.region==='CONCACAF')north(t,p,links,previous,stage,opening)
     else if(t.region==='OFC')representative=oceania(t,p,stage,opening)??undefined
     else asiaAfrica(t,p,links,stage,opening)
     for(const [field,target] of [[links.central,'CCAF.central'],[links.caribbean,'CCAF.caribbean'],[links.third,'CONM.lib'],[links.drop,'CONM.lib']] as const)
       if(code===target&&field)for(const club of field)t.e.movements.push({kind:'qualification',club,target:target==='CONM.lib'?'CONM.sud':'CCAF.cc',entry:field===links.third?'Knockout play-offs':field===links.drop?'Group stage':club===t.e.champion?'R16':'Round one'})
     if(!opening&&entries?.length){
       t.e.globalQualification=entries.filter(r=>t.e.clubs[r.club]).map(r=>({
         club:r.club,confederation:t.region,source:r.source,status:'simulated',route:r.stage,knownBy:cal.input.date
       }))
     }
     if(code==='OFC.pro'&&y===2027&&!pinned&&t.e.globalQualification)for(const q of t.e.globalQualification){
       q.knownBy=confirmedPro2027
       q.status='confirmed'
     }
     if(code==='CCAF.cc'&&!opening&&t.e.globalQualification&&t.e.fixtures.length){
       for(const [cup,field] of [['CCAF.central',previous.central],['CCAF.caribbean',previous.caribbean]] as const){
         field?.forEach((club,i)=>t.e.globalQualification!.push({club,confederation:t.region,source:cup+'/'+(y-1),
           status:'simulated',route:i?'round_one':'round_of_16',knownBy:cal.input.date}))
       }
     }
     if(premier[code]&&t.e.champion){
       const club=code==='OFC.pro'?representative:t.e.champion
       if(!club)continue
       const knownBy=t.e.fixtures.at(-1)!.date
       const list=awards.get(y)??[]
       list.push({club,confederation:t.region,status:'simulated',source:code+'/'+label,knownBy,route:club===t.e.champion?'continental champion':'eligible OFC representative'})
       awards.set(y,list)
     }
   }
   previous=links
 }
 return awards
}
