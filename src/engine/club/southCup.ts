import records from '../../../research/domestic150/south-cups.json'
import {day,warning,type Calendar} from './calendar'
import {roundRobin,standings} from './formats'
import {shuffle} from './match'
import {rememberTable} from './phases'
import {eligible} from './southLeague'
import type {Edition,Pack,Row} from './types'

type Seasons=Map<string,Edition>
const opening:Record<string,string[]>={
  ARG:['Estudiantes de La Plata','Independiente Rivadavia'],
  COL:['Junior FC','Independiente Santa Fe'],
  URU:['Nacional','Peñarol'],
  ECU:['Universidad Católica (Ecuador)','Independiente del Valle'],
  CHI:['Coquimbo Unido','Huachipato','Universidad Católica (Chile)','Deportes Limache']
}
const unique=(ids:(string|undefined)[])=>[...new Set(ids.filter((id):id is string=>!!id))]
export function southCup(cal:Calendar,p:Pack,y:number,current:Seasons,prior?:Seasons){
  const code=p.competition,[h,kind]=code.split('.'),e=cal.open(code,p.title,String(y),[])
  const top=current.get(h+'.1'),pool=current.get(h+'.2')
  const july=y===2026&&cal.input.start==='2026-07-01'
  const date=(md:string)=>y+'-'+md
  const draw=(ids:string[],label:string)=>shuffle(ids.slice().sort(),cal.input.seed,code+y+label)
  function wait(){
    e.deferred=true
    warning(e,'Verified opening results or qualifying field unavailable. No title awarded.')
    return e
  }
  if(!top?.table||!pool?.table)return wait()
  const first=draw(top.table.map(r=>r.club),'top')
  const second=draw(pool.table.map(r=>r.club).filter(id=>eligible(cal,id)),'lower')
  function knockout(field:string[],start:string,spacing:number,legs:(size:number)=>number,neutral=false){
    let ids=field,date=start
    while(ids.length>1){
      const size=2**Math.ceil(Math.log2(ids.length)),byes=size-ids.length
      const pairs=ids.slice(byes,size/2).map((home,i)=>({home,away:ids[ids.length-1-i]}))
      if(h==='ARG'&&kind==='Cup'&&!byes)for(let i=0;i<pairs.length;i++)pairs[i]={home:ids[2*i],away:ids[2*i+1]}
      const won=cal.round(e,'R'+size,pairs,date,legs(size),h==='ARG'||neutral&&size===2,h==='ARG'&&kind==='Cup')
      if(!won)return e
      if(size===2)e.south={runner:ids.find(id=>id!==won[0])}
      ids=[...ids.slice(0,byes),...won]
      date=day(date,spacing)
    }
    if(ids.length){e.champion=ids[0];e.complete=true}
    return e
  }
  if(kind==='SuperCup'||kind==='Trophy'){
    const same=kind==='Trophy'||h==='PAR'
    let field:string[]=[]
    if(!same&&y===2026){
      if(!opening[h])return wait()
      field=opening[h].map(name=>[...first,...second].find(id=>cal.clubs[id].name===name)!)
      if(field.some(id=>!id))return wait()
      if(july&&h!=='ARG'){
        for(const id of field)cal.add(e,id)
        e.champion=field[h==='CHI'?0:1]
        e.complete=true
        warning(e,'Super cup winner carried from the completed edition. Scores unavailable.')
        return e
      }
    }else{
      const source=same?current:prior,league=source?.get(h+'.1'),cup=source?.get(h+'.Cup')
      if(!league?.complete)return wait()
      const {opening:a,closing:b}=league.periodChampions??{}
      const order=league.table!.map(r=>r.club)
      if(kind==='Trophy'&&a&&a===b){
        const runners=unique(league.south?.periodRunners??[])
        if(!runners.length)return wait()
        const opponent=runners.length===1?runners[0]:cal.tie(e,'Playoff',runners[0],runners[1],date('12-10'),1,true)?.winner
        if(!opponent)return e
        field=[a,opponent]
      }else if(kind==='Trophy'||h==='COL')field=unique([a,b,...order]).slice(0,2)
      else if(h==='URU')field=unique([league.champion,league.south?.intermediate,...order]).slice(0,2)
      else {
        if(!cup?.champion)return wait()
        if(h==='CHI')field=unique([order[0],cup.champion,order[1],source?.get('CHI.LeagueCup')?.champion,cup.south?.runner,...order]).slice(0,4)
        else if(h==='PAR')field=unique([order.find(id=>id===a||id===b),cup.champion,cup.south?.runner]).slice(0,2)
        else if(h==='ARG'){
          const trophy=source?.get('ARG.Trophy')
          if(!trophy?.champion)return wait()
          field=unique([trophy.champion,cup.champion,trophy.south?.runner]).slice(0,2)
        }else field=unique([league.champion,cup.champion,cup.south?.runner]).slice(0,2)
      }
    }
    if(field.length<2)return wait()
    return knockout(field,date(same?'12-20':h==='ARG'?'11-12':h==='ECU'?'05-13':'01-11'),6,()=>h==='COL'?2:1,true)
  }

  if(july&&h==='ARG'){
    const remaining=records.july.argentina
    const pending=new Set([0,5,9,11,13])
    const field:string[]=[]
    for(let i=0;i<remaining.length;i++){
      const home=remaining[i]
      if(pending.has(i)){
        const result=cal.tie(e,'R32',home,remaining[i+1],date(i===13?'07-12':i===0||i===11?'07-17':'07-16'),1,true,'R32.'+i,undefined,true)
        if(result)field.push(result.winner)
        i++
      }else{cal.add(e,home);field.push(home)}
    }
    return field.length===16?knockout(field,date('08-18'),35,()=>1,true):e
  }
  if(july&&kind==='LeagueCup'){
    const [a,b,c,d]=records.july.leagueCup
    const finalists=cal.round(e,'R4',[{home:a,away:d},{home:b,away:c}],date('07-08'),2,false,false,date('07-12'))
    return finalists?knockout(finalists,date('07-18'),7,()=>1,true):e
  }
  if(july&&h==='PER')return knockout(records.july.peru,date('07-09'),42,()=>1,true)
  if(july&&h==='COL'){
    const field=records.july.colombia
    const won=cal.round(e,'Qualification',field.slice(0,8).map((home,i)=>({home,away:field[8+i]})),date('07-21'),2)
    const qualifiers=records.groups.COL.flatMap(g=>g.slice(0,2))
    for(const id of qualifiers)cal.add(e,id)
    return won?knockout([...won,...qualifiers],date('09-02'),29,()=>2,true):e
  }
  warning(e,'Projected cup draw within the selected two tiers. Outside entrants omitted.')
  if(july&&!['BOL','URU'].includes(h))warning(e,'Opening cup results unavailable. Simulated draw from July.')
  function groups(ids:string[],count:number,legs:number,places:number,runners:number){
    const tables:Row[][]=[]
    for(let i=0;i<count;i++){
      const fixed=y===2026&&kind==='Cup'&&(h==='PER'||h==='CHI')?records.groups[h][i]:undefined
      const group=fixed?draw(fixed,'group'+i):ids.filter((_,j)=>j%count===i),stage='Group '+String.fromCharCode(65+i)
      const start=date(h==='URU'?'07-20':july||h==='BOL'?'07-02':h==='COL'?'05-06':h==='PER'?'06-11':'02-10')
      roundRobin(group,legs).forEach((pairs,j)=>{
        for(const pair of pairs)cal.game(e,{...pair,stage,round:j+1,date:day(start,j*(h==='PER'?7:july||h==='BOL'||h==='URU'?9:16))})
      })
      const rows=standings(group,e.fixtures.filter(f=>f.stage===stage),{},{},cal.input.seed,code+y+stage)
      rememberTable(e,stage,rows)
      tables.push(rows)
    }
    const direct=tables.flatMap(t=>t.slice(0,h==='PER'&&t.length===4?2:places))
    const best=tables.filter(t=>h!=='PER'||t.length===3).map(t=>t[places]).sort((a,b)=>b.points-a.points||b.gd-a.gd||b.gf-a.gf)
    return [...direct,...best.slice(0,runners)].map(r=>r.club)
  }
  let field:string[]=[]
  if(h==='COL'){
    const opening=top.phaseTables?.Apertura
    if(!opening?.every(r=>r.played===19))return e
    const seeded=opening.slice(0,8).map(r=>r.club)
    const group=groups([...opening.slice(8).map(r=>r.club),...second.slice(8)],4,1,2,0)
    const won=cal.round(e,'Qualification',second.slice(0,8).map((home,i)=>({home,away:seeded[i]})),date('08-10'),2)
    if(!won)return e
    field=[...won,...group]
  }else if(h==='CHI')field=kind==='LeagueCup'?groups(first,4,2,1,0):groups([...first,...second],8,2,2,0)
  else if(h==='PER')field=groups([...first,...second],10,1,1,2)
  else if(h==='BOL')field=groups(first,4,2,2,0)
  else if(h==='VEN'){
    const lower=second.filter(id=>y!==2026||cal.clubs[id].name!=='Marítimo de La Guaira')
    field=[...first.slice(0,8),...groups([...first.slice(8),...lower],5,2,1,3)]
  }else if(h==='ARG')field=[...first,...(y===2026?draw(records.argentineLower,'qualified'):second.slice(0,15))]
  else if(h==='URU')field=groups([...first,...second.slice(0,8)],6,1,2,4)
  else field=[...first,...second]
  if(e.fixtures.some(f=>!f.score))return e
  const legs=(n:number)=>h==='COL'||h==='CHI'&&n>2||h==='ECU'&&n===4||h==='BOL'?2:1
  const start=kind==='LeagueCup'?'07-08':h==='PER'?'07-09':field.length>16?(july?'07-09':'03-11'):'09-03'
  knockout(field,date(start),field.length>16?(july?28:48):h==='PER'?42:kind==='LeagueCup'?11:25,legs,true)
  if(h==='CHI'&&kind==='Cup'&&e.champion&&top.complete&&first.includes(e.champion)){
    const leagueCup=current.get('CHI.LeagueCup')
    const third=top.table.map(r=>r.club).filter(id=>id!==leagueCup?.champion)[2]
    if(!top.table.slice(0,2).some(r=>r.club===e.champion)&&e.champion!==third&&leagueCup?.champion!==e.champion){
      const result=cal.tie(e,'Libertadores playoff',e.champion,third,date('12-16'),1,true)
      if(result){e.south!.playoff=result.winner;e.south!.alternate=result.loser}
      else e.complete=false
    }
  }
  return e
}
