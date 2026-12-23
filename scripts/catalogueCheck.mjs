import {createServer} from 'vite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/data/'+name+'.ts')
const read=name=>readFileSync(new URL('../src/data/'+name,import.meta.url),'utf8')
try {
  const [p,c,e,n,d,g,q,r]=await Promise.all(['players','catalogue','historicalStrengths','nations',
    'historicalDraws','stadiums','qualifierVenues','recordedVenues'].map(load))
  const header='id,name,nationId,position,eraStart,eraEnd,rating\n'
  const valid='a,"A, B",france,GK,1990,2000,81'
  const sheet=row=>['test.csv',header+row,false]
  assert.equal(p.playerIndex([sheet(valid)]).players[0].name,'A, B')
  for(const row of [valid+',',valid.slice(0,-3),valid.replace('GK','YO'),valid.replace('2000','1980'),
    valid.replace('france','unknown'),valid.replace('81',' '),valid.replace('81','NaN'),valid.replace('B"','B')])
    assert.throws(()=>p.playerIndex([sheet(row)]),/test.csv:2/)
  assert.throws(()=>p.playerIndex([sheet(valid+'\n'+valid)]),/test.csv:3/)
  const elo=read('elo_history.csv')
  const lines=elo.split(/\r?\n/)
  lines[1]=lines[1].replace(/,[^,]+$/,',NaN')
  assert.throws(()=>e.parseEloHistoryCsv(lines.join('\n')),/elo_history.csv:2/)
  const anchors=e.HISTORICAL_ERA_ANCHORS
  for(const team of n.ALL_NATION_LIST){
    const id=e.ELO_LINEAGE_MAP[team.id]??team.id
    assert.equal(anchors[id]?.length,e.EPOCH_YEARS.length,team.id)
  }
  const known=new Set(n.ALL_NATION_LIST.map(n=>n.id))
  const playerIds=new Set(p.HISTORICAL_PLAYERS.map(player=>player.id))
  for(const [i,[id,record]] of Object.entries(JSON.parse(read('historical/playerEvidence.json'))).entries()){
    const at='playerEvidence.json:'+(i+1)+' '+id
    assert(playerIds.has(id),at)
    for(const [year,pos] of Object.entries(record[2]))assert(/^\d{4}$/.test(year)&&['GK','DF','MF','FW'].includes(pos),at)
  }
  const draw=d.getAllCuratedFinalsDraws()[0]
  assert.throws(()=>c.validateDraw({...draw,hostIds:['unknown']},'draw.ts:4'),/draw.ts:4 hosts unknown nation/)
  for(const change of [{lat:91},{lng:NaN},{city:' '},{nationId:'bad'},{capacity:-1}])
    assert.throws(()=>c.validateVenue({...g.HISTORICAL_STADIUMS[0],...change},'modernGrounds.json:13',new Set()),/modernGrounds.json:13/)
  const ids=new Set([...g.HISTORICAL_STADIUMS.map(s=>s.id),...q.qualifierGrounds.keys()])
  for(const [i,[key,value]] of Object.entries(JSON.parse(read('historical/qualifierFixtureVenues.json'))).entries()){
    const [,home,away]=key.split('|'),[ground,year]=value.split('|')
    const at='qualifierFixtureVenues.json:'+(i+1)+' '+key+' '+value
    assert(known.has(home)&&known.has(away)&&home!==away&&ids.has(ground)&&/^\d{4}$/.test(year),at)
  }
  for(const [i,[id,[name,city,nation,link]]] of Object.entries(r.recordedGrounds).entries()){
    assert(name&&city&&known.has(nation)&&(!link||ids.has(link)),'worldCupVenues.json:'+(i+1)+' '+id+' '+link)
  }
  for(const [i,id] of Object.values(JSON.parse(read('historical/worldCupVenues.json')).fixtures).entries())
    assert(!id||r.recordedGrounds[id],'worldCupVenues.json fixture:'+(i+1))
  console.log({players:playerIds.size,venues:ids.size,elo:Object.keys(anchors).length,aliases:Object.keys(e.ELO_LINEAGE_MAP).length,
    draws:d.getAllCuratedFinalsDraws().length+d.getAllCuratedQualifyingDraws().length})
} finally {await server.close()}
