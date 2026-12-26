// Shared, read-only split of the pinned historical archive for offline checks.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

export function scoringArchive(path,years){
  assert(path,'Supply the pinned path to Matches.csv')
  const csv=readFileSync(path,'utf8')
  assert.equal(createHash('sha256').update(csv).digest('hex'),'ef224cf2c252f07a842b3bcfd4ba5c718c25cedd8937ffa174a74b86b5ba4221',
    'Expected the documented snapshot of Matches.csv')
  assert(!csv.includes('"')) // This snapshot has no escaped fields.
  const summer=new Set(['SWE','NOR','FIN','IRL'])
  const tiers=[
    'E0 SC0 D1 SP1 I1 F1 P1 T1 N1 B1 G1 AUT DEN SUI POL ROM RUS SWE NOR FIN IRL',
    'E1 SC1 D2 SP2 I2 F2','E2 SC2','E3 SC3','EC'
  ].map(codes=>codes.split(' '))
  const groups=new Map(),seen=new Set()
  for(const line of csv.trimEnd().split(/\r?\n/).slice(1)){
    const [competition,date,,home,away,h,a,,,,,x,y,result]=line.split(',')
    const tier=tiers.findIndex(codes=>codes.includes(competition))+1
    if(!tier)continue
    const annual=summer.has(competition)
    const year=Number(date.slice(0,4))-Number(!annual&&date.slice(5)<'07-01')
    if(!years.includes(year))continue
    const id=[competition,date,home,away].join('/')
    assert(!seen.has(id)&&home&&away&&home!==away)
    seen.add(id)
    if(!x&&!y){
      assert(['G1/2015-05-10/Niki Volos/OFI','G1/2019-03-17/Panathinaikos/Olympiakos'].includes(id))
      continue
    }
    const hg=Number(x),ag=Number(y)
    assert(x&&y&&Number.isInteger(hg)&&Number.isInteger(ag)&&hg>=0&&ag>=0)
    assert.equal(result,hg===ag?'D':hg>ag?'H':'A')
    const season=annual?String(year):year+'-'+String(year+1).slice(2)
    const start=annual?year+'-07-01':(year+1)+'-01-01'
    const key=competition+'/'+season
    if(!groups.has(key))groups.set(key,{competition,tier,season,start,results:[],later:[],year,annual})
    const group=groups.get(key)
    const f={id,date,home,away,counts:true}
    const row={...f,hg,ag,h:Number(h),a:Number(a)}
    if(date<start)group.results.push(row)
    else group.later.push(row)
  }
  return groups.values()
}
