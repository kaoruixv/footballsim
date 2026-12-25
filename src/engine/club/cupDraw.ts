import type {Calendar} from './calendar'
import type {Pairing} from './types'

// Entrants are already shuffled. Preserve the random order within each
// section. An odd section contributes one floater to the residual draw.
export function regionalPairs(cal:Calendar,ids:string[],efl:boolean) {
  const sections=new Map<string,string[]>()
  const north=/^(Accrington|Barnsley|Blackburn|Blackpool|Bolton|Bradford|Burnley|Burton|Chesterfield|Crewe|Derby|Doncaster|Everton|Fleetwood|Grimsby|Huddersfield|Hull|Leeds|Lincoln|Liverpool|Manchester|Mansfield|Middlesbrough|Newcastle|Nottingham|Notts|Oldham|Port Vale|Preston|Rochdale|Rotherham|Salford|Sheffield|Shrewsbury|Stockport|Stoke|Sunderland|Tranmere|West Bromwich|Wigan|Wolverhampton|Wrexham|York)\b/
  const residual:string[]=[],pairs:Pairing[]=[]
  for(const id of ids) {
    const section=cal.input.options.cupRegions?.[id] ?? (efl?(north.test(cal.clubs[id].name)?'north':'south'):cal.input.options.regions?.[id])
    if(!section) { residual.push(id); continue }
    if(!sections.has(section)) sections.set(section,[])
    sections.get(section)!.push(id)
  }
  for(const group of sections.values()) {
    if(group.length%2) residual.push(group.pop()!)
    for(let i=0;i<group.length;i+=2) pairs.push({home:group[i],away:group[i+1]})
  }
  for(let i=0;i<residual.length;i+=2) pairs.push({home:residual[i],away:residual[i+1]})
  return pairs
}

// Preserve the bracket position through an upset. Hosting still depends on
// the entrant's original number, including the semi-final return leg.
export function italianRound(ids:string[],field:string[],slots:Map<string,number>,n:number) {
  const ranked=field.slice().sort((a,b)=>slots.get(a)!-slots.get(b)!)
  const byes=ranked.splice(0,ranked.length-n)
  const games=ranked.slice(0,n/2).map((a,i)=>{
    const b=ranked[n-1-i]
    const [high,low]=ids.indexOf(a)<ids.indexOf(b)?[a,b]:[b,a]
    return n===4?{home:low,away:high}:{home:high,away:low}
  })
  return {byes,games}
}
