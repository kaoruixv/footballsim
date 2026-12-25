// Tens of thousands of fixtures share the same small set of dates. Cache
// pure date arithmetic only, never bookings, results or club identities.
const offsets=new Map<string,Map<number,string>>()
export function day(date:string,n=0){
  let days=offsets.get(date)
  if(!days){
    if(offsets.size>=4096)offsets.clear()
    offsets.set(date,days=new Map())
  }
  const cached=days.get(n)
  if(cached)return cached
  const result=new Date(Date.parse(date)+86400000*n).toISOString().slice(0,10)
  days.set(n,result)
  return result
}
