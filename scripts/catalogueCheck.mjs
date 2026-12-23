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
  const careerEvidence=JSON.parse(read('historical/internationalPlayerCareers.json'))
  for(const [id,{debutYear,finalCapYear,capYears,birthDate}] of Object.entries(careerEvidence)){
    const at='internationalPlayerCareers.json '+id
    assert(playerIds.has(id)&&!id.startsWith('db_'),at)
    assert(Number.isInteger(debutYear)&&debutYear>=1800,at)
    assert(finalCapYear===undefined||(Number.isInteger(finalCapYear)&&finalCapYear>=debutYear),at)
    assert(!birthDate||(/^\d{4}-\d{2}-\d{2}$/.test(birthDate)&&+birthDate.slice(0,4)<debutYear),at)
    assert((capYears??[]).every((year,i,years)=>Number.isInteger(year)&&year>=debutYear&&
      year<=(finalCapYear??Infinity)&&(i===0||year>years[i-1])),at)
  }
  const {getSquadForNation}=await server.ssrLoadModule('/src/engine/squads.ts')
  const russia=n.ALL_NATION_LIST.find(team=>team.id==='russia')
  const russia2004=getSquadForNation(russia,2004)
  assert(russia2004.length>=23&&russia2004.every(player=>player.source==='documented'&&player.internationalCareer))
  assert.deepEqual(russia2004.find(player=>player.id==='cls_rus_akinfeev')?.internationalCareer,{debutYear:2004,finalCapYear:2018})
  assert(russia2004.some(player=>player.id==='wc_russia_P-04731_2002')) // Legacy estimates ended in 2003.
  assert(russia2004.some(player=>player.id==='rus_onopko'))
  assert(!getSquadForNation(russia,2005).some(player=>player.id==='rus_onopko'))
  assert(!getSquadForNation(russia,2003).some(player=>player.id==='cls_rus_akinfeev'))
  assert(!getSquadForNation(russia,2019,'WORLD_CUP').some(player=>player.id==='cls_rus_akinfeev'))
  const argentina=n.ALL_NATION_LIST.find(team=>team.id==='argentina')
  assert(getSquadForNation(argentina,2026).some(player=>player.id==='arg_messi'))
  assert(!getSquadForNation(argentina,2027).some(player=>player.id==='arg_messi'))
  const nationsWithDatedCareers=new Set(p.HISTORICAL_PLAYERS.filter(player=>{
    const career=player.internationalCareer
    return career&&(career.finalCapYear??player.capYears?.at(-1)??career.debutYear)>career.debutYear
  }).map(player=>player.nationId))
  for(const team of n.ALL_NATION_LIST.filter(team=>!team.isHistorical)){
    assert(nationsWithDatedCareers.has(team.id),team.id+' missing a debut and later senior cap')
  }
  const scotland=n.ALL_NATION_LIST.find(team=>team.id==='scotland')
  assert(getSquadForNation(scotland,1971).some(player=>player.id==='sco_dalglish'))
  assert(getSquadForNation(scotland,1986).some(player=>player.id==='sco_dalglish'))
  assert(!getSquadForNation(scotland,1987).some(player=>player.id==='sco_dalglish'))
  const britishVirginIslands=n.ALL_NATION_LIST.find(team=>team.id==='british_virgin')
  const chalwell=getSquadForNation(britishVirginIslands,2027).find(player=>player.id==='glb_vgb_chalwell')
  assert.equal(chalwell?.internationalCareer?.debutYear,2021)
  assert.equal(chalwell?.lastRecordedCapYear,2026)
  assert.equal(chalwell?.internationalCareer?.finalCapYear,undefined)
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
