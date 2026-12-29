// Rebuild the dated score ledger from the checked-in July core packs.
// Each source pack retains its original source URL and fixture IDs.
import assert from 'node:assert/strict'
import {readFile, readdir, writeFile} from 'node:fs/promises'
import {createServer} from 'vite'

const january='2026-01-01'
const july='2026-07-01'
const directory=date=>new URL('../club-data/c0-18/'+date+'/core/',import.meta.url)
const read=async(date,file)=>JSON.parse(await readFile(new URL(file,directory(date)),'utf8'))
const destination=new URL('../src/engine/club/calendarResults.json',import.meta.url)

function regularSeason(rule){
  return rule?.calendar==='summer' && (rule.legs??2)===2 &&
    !rule.split && !rule.championship && !rule.regionalGroups && !rule.interzone &&
    !rule.playout && !rule.relegationTie && !rule.promotion
}

function rows(pack){
  const pairings=new Set()
  const bookings=new Set()
  const scores=[]
  for(const {date,home,away,hg,ag,counts} of pack.results){
    assert(date>=january && date<july && new Date(date).toISOString().slice(0,10)===date)
    assert(counts && home!==away && Object.hasOwn(pack.clubs,home) && Object.hasOwn(pack.clubs,away))
    assert([hg,ag].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=99))
    const pair=home+'/'+away
    assert(!pairings.has(pair),'Duplicate pairing in '+pack.competition)
    pairings.add(pair)
    for(const id of [home,away]){
      const booking=date+'/'+id
      assert(!bookings.has(booking),'Double booking in '+pack.competition)
      bookings.add(booking)
    }
    scores.push([date,home,away,hg,ag])
  }
  return scores.sort(([a,h],[b,k])=>a.localeCompare(b)||h.localeCompare(k))
}

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try {
  const {leagueRulesFor,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const options={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9'}
  const first=leagueRulesFor(january,2025,options)
  const second=leagueRulesFor(july,2026,options)
  const files=new Set(await readdir(directory(january)))
  const ledger={}
  for(const file of (await readdir(directory(july))).sort()){
    if(!file.endsWith('.json')||!files.has(file))continue
    const code=file.slice(0,-5)
    if(!regularSeason(first[code])||!regularSeason(second[code]))continue
    const [opening,archive]=await Promise.all([read(january,file),read(july,file)])
    if(!archive.results.length||opening.season!==archive.season||opening.results.length)continue
    assert.equal(opening.competition,code)
    assert.equal(archive.competition,code)
    assert.equal(opening.start,january)
    assert.equal(archive.start,july)
    assert.equal(opening.season,'2026')
    const ids=Object.keys(opening.clubs).sort()
    assert.deepEqual(ids,Object.keys(archive.clubs).sort())
    assert.equal(ids.length,first[code].size)
    assert.equal(ids.length,second[code].size)
    for(const id of ids)assert.equal(opening.clubs[id].name,archive.clubs[id].name)
    ledger[code+'/'+opening.season]=rows(archive)
  }
  assert(Object.keys(ledger).length)
  if(process.argv.includes('--check'))assert.deepEqual(JSON.parse(await readFile(destination,'utf8')),ledger)
  else await writeFile(destination,JSON.stringify(ledger)+'\n')
  console.log(Object.keys(ledger).length,'calendar leagues,',Object.values(ledger).flat().length,'verified results')
}finally{
  await server.close()
}
