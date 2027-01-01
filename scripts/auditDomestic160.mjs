import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'

const read=async file=>JSON.parse(await readFile(file,'utf8'))
const registry=await read('research/FootballSim-UEFA-Competition-Registry.json')
const confirmed=registry.additionalCompetitionCandidates.filter(row=>row.status==='active-confirmed')
const uefa=new Set(registry.associationProfiles.map(row=>row.association))
const starts=['2026-01-01','2026-07-01']
const categories=['national','league','super','specialist']
const host=code=>code.split('.')[0]
const federation=/^(UEFA|CAF|AFC|CCAF|CONM|OFC|FIFA)\./
const server=await createServer({logLevel:'error',optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const {generatedEntries}=await server.ssrLoadModule('/src/club/database.ts')
  const {hasFormat}=await server.ssrLoadModule('/src/club/bridge.ts')
  const {registryCompetitions}=await server.ssrLoadModule('/src/engine/club/registryRules.ts')
  function classify(code){
    // Competition IDs predate the category registry. Peru's Copa de la Liga
    // uses .Cup, and Malta's National Cup is a restricted secondary field.
    if(code==='PER.Cup'||code==='ENG.EFL')return 'league'
    if(code==='ENG.FA'||code.endsWith('.Cup'))return 'national'
    const kind=registryCompetitions[code]?.category
    if(kind==='league-cup'||code.endsWith('.LeagueCup'))return 'league'
    if(kind==='supercup'||/\.(Super[Cc]up|Shield|PresidentsCup)$/.test(code))return 'super'
    return 'specialist'
  }

  const hosts=new Set(), byStart=new Map()
  for(const start of starts){
    const index=await read('club-data/c0-18/'+start+'/index.json')
    const all=[...index.competitions,...generatedEntries(start,true)]
    const ids=new Set(all.map(p=>p.competition))
    assert.equal(ids.size,all.length,start+' duplicate competition ID')
    assert(!all.some(row=>row.competition.startsWith('ENG.10')||
      row.competition.startsWith('ENG.')&&row.tier>=10),start+' English eligibility boundary')
    assert(ids.has('ENG.FAVase')&&!all.find(row=>row.competition==='ENG.FAVase').tier)
    const rows=new Map(), codes=new Set()
    for(const {competition:code,tier} of all){
      if(federation.test(code)||!hasFormat(code,start))continue
      const association=host(code)
      hosts.add(association)
      if(!rows.has(association))rows.set(association,{leagues:0,national:[],league:[],super:[],specialist:[]})
      const row=rows.get(association)
      if(tier)row.leagues++
      else {
        row[classify(code)].push(code)
        codes.add(code)
      }
    }
    byStart.set(start,{rows,codes})
  }

  const lines=['association,start,leagues,'+categories.join(',')+',UEFA confirmed outside catalogue']
  for(const association of [...hosts].sort()){
    for(const [start,{rows,codes}] of byStart){
      const row=rows.get(association)
      const held=confirmed.filter(c=>c.association===association&&!codes.has(c.proposalId))
      if(!row)continue
      const columns=categories.map(category=>row[category].sort().join(' '))
      lines.push([association,start,row.leagues,...columns,held.map(c=>c.proposalId).join(' ')].join(','))
    }
  }
  const csv=lines.join('\n')+'\n'
  if(process.argv.includes('--csv'))process.stdout.write(csv)
  else {
    // The pinned audit is a regression floor. Additions must not hide a
    // removed legacy competition or distort the original 37-entry queue.
    const snapshot=await readFile('research/cups160/audit.csv','utf8')
    const baseline=snapshot.trimEnd().split('\n').slice(1).map(line=>line.split(','))
    assert.equal(csv,await readFile('research/cups160/current.csv','utf8'),'Refresh the two-start audit after reviewing competition changes')
    assert.equal(confirmed.length,45)
    // The expanded catalogue also counts Brazil's database-only Série C feeder.
    const extraLeagues=new Map([['RUS',17],['BRA',2],['SRB',4],['ARG',3],['MEX',1],['COL',1],['CHI',2],['URU',2],['ECU',2],['PER',2],['FRA',8],['POR',24],['BEL',5],['NED',4],['ESP',18],['AUT',9],['ITA',28],['TUR',2],['UKR',2]])
    // Restored July-only regional groups; January already includes them.
    const julyRestored=new Map([['FRA',3],['ITA',9],['NED',2],['AUT',4]])
    const janExtraLeagues=new Map([['GRE',6]])
    for(const [start,{rows,codes}] of byStart){
      const original=baseline.filter(row=>row[1]===start)
      const legacy=new Set(original.flatMap(row=>row.slice(3,7).join(' ').split(' ').filter(Boolean)))
      const missing=confirmed.map(c=>c.proposalId).filter(id=>!legacy.has(id))
      assert.equal(missing.length,37)
      assert.equal(missing.filter(id=>!codes.has(id)).length,start===starts[0]?2:3)
      assert.deepEqual(original.flatMap(row=>row.at(-1).split(' ').filter(Boolean)).sort(),missing.slice().sort())
      assert.deepEqual(missing.filter(id=>!codes.has(id)&&!['CYP.LowerCup','ENG.NationalLeagueCup'].includes(id)).sort(),
        [...(start===starts[0]?['EST.SmallCup']:[]),'GER.StateCups'])
      // The registry has one German umbrella proposal. Individual associations
      // retain separate editions. Leave the incomplete umbrella in the queue.
      const states=[...codes].filter(c=>c.startsWith('GER.StateCups.'))
      assert.equal(states.length,start===starts[0]?3:21)
      for(const region of ['BER','BAD','NDS'])assert(states.includes('GER.StateCups.'+region))
      assert.equal(codes.has('AUS.Cup'),start===starts[1])
      assert.equal(legacy.size,start===starts[0]?105:101)
      assert.equal(original.filter(row=>uefa.has(row[0])).length,55)
      for(const [association,,leagues] of original){
        assert.equal(rows.get(association)?.leagues,Number(leagues)+(extraLeagues.get(association)??0)+(start===starts[0]?(janExtraLeagues.get(association)??0):0)+(start===starts[1]?julyRestored.get(association)??0:0),start+' '+association+' league inventory')
      }
      for(const code of legacy)assert(codes.has(code),start+' removed '+code)
      for(const code of codes)assert(!/^[A-Z]{3}\.\d/.test(code),start+' misclassified league '+code)
      const totals=categories.map(category=>category+' '+[...rows.values()].reduce((n,r)=>n+r[category].length,0))
      console.log(start,rows.size,'hosts,',codes.size,'cups,',totals.join(', '))
      console.log('New IDs:',[...codes].filter(id=>!legacy.has(id)).sort().join(' '))
      console.log('UEFA remaining from 37:',missing.filter(id=>!codes.has(id)).join(' '))
      console.log('No national cup code:',[...rows].filter(([,r])=>!r.national.length).map(([id])=>id).sort().join(' '))
    }
  }
}finally{await server.close()}
