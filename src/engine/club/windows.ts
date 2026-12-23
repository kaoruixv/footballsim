// Target dates in the published 2026/27 windows. Beyond that season
// these are scheduling templates, not a claim about a future calendar.
export function europeanDates(code:string,year:number) {
  const cl=code==='UEFA.cl', co=code==='UEFA.co'
  const league=cl ? ['09-09','10-14','10-21','11-04','11-25','12-09','01-20','01-27'] :
    co ? ['10-15','10-22','11-05','11-26','12-10','12-17'] :
    ['09-17','10-15','10-22','11-05','11-26','12-10','01-21','01-28']
  const knockout=year===2025 ?
    cl?['02-17','03-10','04-07','04-28','05-30']:['02-19','03-12','04-09','04-30',co?'05-27':'05-20'] :
    cl?['02-16','03-09','04-06','04-27','06-05']:['02-18','03-11','04-08','04-29',co?'06-02':'05-26']
  return {league, knockout:knockout.map(date=>year+1+'-'+date)}
}

const breaks:Record<number,string[][]>={
  2026:[['03-23','03-31'],['05-25','07-19'],['09-21','10-06'],['11-09','11-17']],
  2027:[['03-22','03-30'],['06-07','06-15'],['09-20','10-05'],['11-08','11-16']],
  2028:[['03-20','03-28'],['09-18','10-03'],['11-13','11-21']]
}
export function international(date:string) {
  const md=date.slice(5)
  return breaks[Number(date.slice(0,4))]?.some(([start,end])=>md>=start&&md<=end)??false
}
