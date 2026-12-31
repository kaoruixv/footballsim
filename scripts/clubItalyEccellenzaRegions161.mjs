import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const read=file=>JSON.parse(readFileSync(file))
const evidence=read('research/west/west.json')
const areas=read('src/engine/club/areaByClub.json')
const map=read('src/engine/club/italyEccellenzaRegions161.json')
const anchors=['2026-01-01','2026-07-01']
const source={
  lo:'lombardia',to:'toscana',ca:'campania',ve:'veneto',er:'emilia-romagna',la:'lazio',si:'sicilia',
  pu:'puglia',pi:'piemonte-valle-d-aosta',li:'liguria',ma:'marche',um:'umbria',ab:'abruzzo',sa:'sardegna',
  cl:'calabria',fr:'friuli-venezia-giulia',ba:'basilicata',tr:'trentino-alto-adige',mo:'molise',sm:'emilia-romagna'
}
const regionOf=code=>code.replace('ITA.5.','').replace(/-[abc]$/,'')
const playable=new Set()
for(const start of anchors){
  const ids=evidence.memberships.filter(m=>m.group.startsWith(start+'/ITA.')&&/\/ITA\.[1-4](?:\.|$)/.test(m.group)).map(m=>m.id)
  assert.equal(new Set(ids).size,262)
  for(const id of ids){
    playable.add(id)
    const region=map.regions[id]
    assert(region,'Missing stable committee '+id)
    const exception=map.exceptions[id]
    assert.equal(region,exception?.committee??source[areas[id]])
    if(exception)assert(exception.sources.length>0)
    assert(Object.keys(evidence.groups).some(code=>code.startsWith(start+'/ITA.5.')&&regionOf(code.split('/')[1])===region))
    const group=map.preferred[start][id]
    if(!group)continue
    assert.equal(regionOf(group),region)
    const observed=map.observed[id]??{}
    const history=Object.keys(observed).filter(a=>a<=start).sort()
    if(history.length)assert.equal(group,observed[history.at(-1)])
    else assert.equal(id,'c73a0f2a39c6a2e61389') // Heraclea's verified 2024/25 affiliation.
  }
  assert.equal(Object.keys(map.preferred[start]).length,start===anchors[0]?1:37)
}
assert.equal(playable.size,305)
assert.deepEqual(new Set(Object.keys(map.regions)),playable)
assert.equal(Object.keys(map.observed).length,61)
for(const [id,history] of Object.entries(map.observed)){
  for(const [start,group] of Object.entries(history)){
    assert(evidence.memberships.some(m=>m.id===id&&m.group===start+'/'+group))
    assert.equal(regionOf(group),map.regions[id])
  }
}
assert.equal(map.regions['c73a0f2a39c6a2e61389'],'campania')
assert.equal(map.regions['f9f08d28ce0c553e940c'],'emilia-romagna')
console.log('PASS Italy Eccellenza return geography: 305 exact IDs, all 524 dated placements, 61 staged group histories, 2 verified committee exceptions; no cross-region subgroup preferences')
