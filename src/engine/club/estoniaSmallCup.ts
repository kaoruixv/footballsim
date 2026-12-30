import {editionKey,warning,type Calendar} from './calendar'
import {shuffle} from './match'
import type {Club,Edition} from './types'
import type {RegistryField} from './registryRules'

// EJL squad keys and official protocols: research/cups160/estonia.md.
// FC Elva III is a separate registration from FC Elva U21.
const elva='7ad43f365c025675be36',raasiku='739001888635c1c8993f',helm='26acca8f94b96c298820',kohvile='c59acad171bd7d987bfd'
export function smallCupGuests():Record<string,Club>{
  // Lowest observed July EST.5 strength, used only for simulation.
  const guest=(id:string,name:string):Club=>({id,name,association:'EST',elo:null,estimate:588})
  return {
    [elva]:guest(elva,'FC Elva III'),
    [raasiku]:guest(raasiku,'FC Raasiku Valla'),
    [helm]:guest(helm,'Tartu Team Helm'),
    [kohvile]:guest(kohvile,'RL. FC Kohvile')
  }
}

// EJL competition 62. Preserve the order of the last 16, including
// the unplayed fifth tie. Only the six outcomes known by June 30 advance.
const opening=[
  {home:'7032bdfa2922157a9df5',away:'8d76472f0aea6ff1b40d',date:'2026-06-16',score:{hg:2,ag:2,kicks:[5,4] as [number,number]}},
  {home:'7a67fc44ef3d54a4d6c3',away:'87bc000e71f51848ecfd',date:'2026-06-18',score:{hg:4,ag:1}},
  {home:'34b775eeac00ad94a667',away:'de7cff9aa533886ca6b9',date:'2026-06-18',score:{hg:0,ag:1}},
  {home:'eeb2ee27dbb79553dc5f',away:'d4e6cf2c814973ac0691',date:'2026-06-18',score:{hg:4,ag:0}},
  {home:elva,away:raasiku,date:'2026-06-25',walkover:true},
  {home:'a25060490a2dc916c986',away:'dbc7fe0ecb63e336ce78',date:'2026-06-28',score:{hg:1,ag:3}},
  {home:helm,away:'c818f8650808a76795f8',date:'2026-07-08'},
  {home:kohvile,away:'795c25c2b0178f173295',date:'2026-07-15'}
]

export function estoniaSmallCup(cal:Calendar,e:Edition,year:number,current:Map<string,Edition>,packet?:RegistryField){
  const first=year===2026&&cal.input.start==='2026-07-01'
  const ids=first?opening.flatMap(g=>[g.home,g.away]):packet?.groups[0]??[]
  // Art. 11 admits registered lower-league and recreational squads, including
  // B and third teams. A fresh registration is needed each year.
  const higher=new Set(['EST.1','EST.2','EST.3'].flatMap(c=>Object.keys(current.get(c)?.clubs??{})))
  if(ids.length!==16||new Set(ids).size!==16||!first&&packet?.groups.length!==1||
    ids.some(id=>cal.clubs[id]?.association!=='EST'||cal.clubs[id].placeholder||!first&&higher.has(id))){
    e.deferred=true
    warning(e,'Requires a dated EJL last 16 from Teine liiga, Teine liiga B, lower divisions or Rahvaliiga.')
    return e
  }
  for(const id of ids)cal.add(e,id)
  const draw=(teams:string[],stage:string)=>{
    const shuffled=shuffle(teams.slice().sort(),cal.input.seed,editionKey(e)+'/'+stage)
    return Array.from({length:teams.length/2},(_,i)=>({home:shuffled[i*2],away:shuffled[i*2+1]}))
  }
  warning(e,'Single legs. First drawn hosts, direct penalties after 90 minutes. Draws and dates projected. EJL designates the final venue.')
  warning(e,'The UEFA Regions’ Cup uses a separately registered amateur representative. No automatic UEFA club place.')
  let eight:string[]|undefined
  if(first){
    warning(e,'25 June: FC Elva III advanced by walkover against FC Raasiku Valla. No goals or played fixture. Two published last-16 pairings remain, with projected dates.')
    const winners=opening.map(({home,away,score,date,walkover},i)=>{
      if(walkover)return home
      let winner:string|undefined
      if(score){
        const margin=score.hg-score.ag||(score.kicks?score.kicks[0]-score.kicks[1]:0)
        winner=margin>0?home:away
      }
      return cal.game(e,{home,away,date,stage:'R16',tie:'R16.'+(i+1),leg:1,deciding:true,directKicks:true,
        publishedPairing:true,...(score?{source:'historical' as const,score,winner,publishedDate:true as const}:{})},undefined,!!score).winner
    })
    if(winners.every(id=>id!==undefined))eight=winners
  }else eight=cal.round(e,'R16',draw(ids,'R16'),year+'-06-18',1,false,true)
  if(!eight)return e
  const four=cal.round(e,'QF',draw(eight,'QF'),year+'-07-29',1,false,true)
  if(!four)return e
  // Art. 31.2 assigns the two semifinal paths to the final at the semifinal draw.
  const semis=draw(four,'SF')
  const [home,away]=shuffle([0,1],cal.input.seed,editionKey(e)+'/final-sides')
  const two=cal.round(e,'SF',semis,year+'-08-19',1,false,true)
  if(!two)return e
  const winner=cal.round(e,'final',[{home:two[home],away:two[away]}],year+'-08-29',1,true,true)?.[0]
  if(winner){e.complete=true;e.champion=winner}
  return e
}
