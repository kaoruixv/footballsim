import records from './localitiesV1.json'
import {reserveIdentity} from './reserveIdentity'

type LocalityRow=[string,string,string|null,string|null,string|null]
const localities=records as unknown as Readonly<Record<string,LocalityRow>>
export function clubLocality(id:string){
  const row=Object.hasOwn(localities,id)?localities[id]:undefined
  return row?{association:row[0],city:row[2],region:row[3],regionKind:row[4]}:undefined
}
// Same city, not merely same county, feeder association or shared ground.
// Reserve and academy sides do not acquire a new rivalry from geography.
export function localDerby(home:string,away:string):string|undefined{
  if(home===away||reserveIdentity(home)||reserveIdentity(away))return
  const a=localities[home],b=localities[away]
  if(a&&b&&a[0]===b[0]&&a[1]&&a[1]===b[1])return a[2]??undefined
}
