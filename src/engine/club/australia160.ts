import {warning,editionKey,type Calendar} from './calendar'
import {shuffle} from './match'
import type {Club,Edition,Start} from './types'
import type {RegistryField} from './registryRules'

// 25 June local schedule. Regional database identities take priority over
// the five cup-only registrations. No Australian division is implied.
const roster:{id:string;name:string;estimate:number;professional?:boolean}[]=[
  {id:'4e556b5cf79f20a3336a',name:"APIA Leichhardt",estimate:1398},
  {id:'53026011a18565c29d15',name:"Peninsula Power",estimate:1358},
  {id:'3857130a80b4ba54e787',name:"Rochedale Rovers",estimate:1334},
  {id:'a84b5ef5c60d0233bd78',name:"SD Raiders",estimate:1334},
  {id:'6f1aa3e9d1c8a2b14289',name:"Marlin Coast Rangers FC",estimate:1357},
  {id:'916fec52c931e2cd22fc',name:"Brunswick Juventus FC",estimate:1357},
  {id:'4150ee67a5dd60946bd4',name:"FK Beograd",estimate:1358},
  {id:'a8ff06ce8d4c09324daf',name:"North Sunshine Eagles FC",estimate:1357},
  {id:'82814a50fb81f2c49fc5',name:"Bayswater City",estimate:1406},
  {id:'2aa3700316d3284a52f7',name:"Sydney FC",estimate:1463,professional:true},
  {id:'8dfdb1b9e549a853d3c4',name:"Preston Lions",estimate:1355},
  {id:'26c5ddee30fa1b5c5dc2',name:"Newcastle Jets FC",estimate:1448,professional:true},
  {id:'8ff44ae0bf6ef91fb783',name:"Lions FC",estimate:1384},
  {id:'45c5dd7d052e13f003ca',name:"Perth Glory",estimate:1410,professional:true},
  {id:'3e4531bd6dd721fc41b7',name:"Cumberland United FC",estimate:1357},
  {id:'220e5748c079181c6681',name:"Heidelberg United",estimate:1391},
  {id:'09a06b7205ef28175217',name:"Azzurri United FC",estimate:1357},
  {id:'a14147508f5ce1efa095',name:"Macarthur FC",estimate:1506,professional:true},
  {id:'0db078e1761472331d9b',name:"Sydney United 58",estimate:1353},
  {id:'73e0c32f19e4cae132a3',name:"Central Coast Mariners",estimate:1423,professional:true},
  {id:'9507947616e119fd001a',name:"Maitland FC",estimate:1348},
  {id:'b370459f6cd011d953c9',name:"Fremantle City",estimate:1284},
  {id:'f5c08101239946c0bc68',name:"Tigers FC",estimate:1372},
  {id:'e2846f7be0d1973b268f',name:"Western Sydney Wanderers",estimate:1372,professional:true},
  {id:'d86731a4925ee16aab60',name:"Kingborough Lions United",estimate:1355},
  {id:'37ff9d9bf1117e1af3fa',name:"Melbourne Victory",estimate:1473,professional:true},
  {id:'91b5d2fe2644f0460f5e',name:"Weston Bears",estimate:1369},
  {id:'8f7df37a56e214a1e8c3',name:"Melbourne City FC",estimate:1483,professional:true},
  {id:'4ccdcee2dca22d0cf064',name:"South Melbourne FC",estimate:1287},
  {id:'df3bc55b896c522da543',name:"Adelaide United",estimate:1501,professional:true},
  {id:'e44009879ce79afc4d68',name:"Sydney Olympic",estimate:1345},
  {id:'8f647b07c84c5100aabd',name:"Brisbane Roar",estimate:1395,professional:true},
]
const keys=roster.map(t=>t.id)
const days=['2026-07-14','2026-07-14','2026-07-15','2026-07-15','2026-07-21','2026-07-21','2026-07-21','2026-07-21','2026-07-22','2026-07-22','2026-07-22','2026-07-22','2026-07-26','2026-07-26','2026-07-30','2026-07-30']

export function australiaGuests(start:Start):Record<string,Club>{
  if(start!=='2026-07-01')return {}
  return Object.fromEntries(roster.map(({id,name,estimate})=>[id,{id,name,association:'AUS',elo:null,estimate}]))
}

export function australiaDates(start:Start,selected:boolean){
  if(!selected||start!=='2026-07-01')return []
  return days.map((date,i)=>({home:keys[2*i],away:keys[2*i+1],date}))
}

export function australiaCup(cal:Calendar,e:Edition,year:number,packet?:RegistryField){
  const first=year===2026&&cal.input.start==='2026-07-01'
  // Annual packet in published tie order. One A-League group, then
  // one federation group, with the Championship entrant included once.
  const [professionals=[],federation=[]]=packet?.groups??[]
  const league=first?roster.filter(t=>t.professional).map(t=>t.id):professionals
  const entries=first?keys:[...professionals,...federation]
  if(entries.length!==32||new Set(entries).size!==32||league.length!==10||(!first&&packet?.groups.length!==2)||
    entries.some(id=>cal.clubs[id]?.association!=='AUS'||cal.clubs[id].placeholder||cal.input.options.reserveParents?.[id])){
    e.deferred=true
    warning(e,'Awaiting this season’s ten Australian A-League and 22 federation registrations, including the Championship route.')
    return e
  }
  for(const id of entries)cal.add(e,id)
  warning(e,'Australia Cup final rounds. Federation sides host A-League opponents before the final. Extra time then penalties. Later draw, dates and final venue projected. ACL Two access subject to licensing.')
  const professional=new Set(league)
  const draw=(ids:string[],stage:string)=>shuffle(ids.slice().sort(),cal.input.seed,editionKey(e)+'/'+stage)
  let live=first?entries:draw(entries,'R32')
  for(const [stage,on] of [['R32','07-21'],['R16','08-09'],['QF','08-22'],['SF','09-13'],['final','10-10']]){
    const fixed=first&&stage==='R32'
    // The R16, QF and SF draw happens in one sitting. Shuffling the
    // last 16 once gives an ordered bracket, independent of scores.
    if(stage==='R16')live=draw(live,stage)
    const games=Array.from({length:live.length/2},(_,i)=>{
      let home=live[2*i],away=live[2*i+1]
      if(stage!=='final'&&professional.has(home)&&!professional.has(away))[home,away]=[away,home]
      return cal.game(e,{home,away,stage,date:fixed?days[i]:year+'-'+on,tie:stage+'.'+(i+1),leg:1,
        deciding:true,neutral:stage==='final',...(fixed?{publishedDate:true as const,publishedPairing:true as const}:{})},undefined,fixed)
    })
    if(games.some(g=>!g.winner))return e
    live=games.map(g=>g.winner!)
  }
  e.complete=true
  e.champion=live[0]
  return e
}
