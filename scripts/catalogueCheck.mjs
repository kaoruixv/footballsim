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
  for(const [id,{debutYear,finalCapYear,capYears,birthDate,capNationId}] of Object.entries(careerEvidence)){
    const at='internationalPlayerCareers.json '+id
    assert(playerIds.has(id)&&!id.startsWith('db_'),at)
    assert(!capNationId || known.has(capNationId),at)
    assert(Number.isInteger(debutYear)&&debutYear>=1800,at)
    assert(finalCapYear===undefined||(Number.isInteger(finalCapYear)&&finalCapYear>=debutYear),at)
    assert(!birthDate||(/^\d{4}-\d{2}-\d{2}$/.test(birthDate)&&+birthDate.slice(0,4)<debutYear),at)
    assert((capYears??[]).every((year,i,years)=>Number.isInteger(year)&&year>=debutYear&&
      year<=(finalCapYear??Infinity)&&(i===0||year>years[i-1])),at)
  }
  const {getSquadForNation}=await server.ssrLoadModule('/src/engine/squads.ts')
  const byPlayerId=new Map(p.HISTORICAL_PLAYERS.map(player=>[player.id,player]))
  const {uncapped,recordedCaps}=JSON.parse(read('historical/otherInternationalEvidence.json'))
  const individualCaps=new Map()
  c.readSheet('individual-cap-sources.csv',read('../../docs/individual-cap-sources.csv'),
    'playerId,nationId,years,source',([id,nation,years,url],at)=>{
      assert.equal(byPlayerId.get(id)?.nationId,nation,at)
      assert(!individualCaps.has(id) && new URL(url).protocol==='https:',at)
      const dates=years.split('|').map(Number)
      assert(dates.every(y=>recordedCaps[id]?.includes(y)),at)
      individualCaps.set(id,dates)
    })
  for(const [id,years] of Object.entries(recordedCaps)){
    const player=byPlayerId.get(id)
    assert(player && !player.uncapped && !player.internationalCareer,id)
    assert(years.length && years.every((y,i)=>Number.isInteger(y) && (!i||y>years[i-1]) &&
      (player.observations?.[y] || individualCaps.get(id)?.includes(y))),id)
    assert.deepEqual(player.capYears,years,id)
  }
  assert.equal(uncapped.length,new Set(uncapped).size)
  for(const id of uncapped){
    const player=byPlayerId.get(id)
    assert(player?.uncapped && !player.capYears && !careerEvidence[id],id)
  }
  // Release career coverage: estimated endpoints stay distinct from sourced caps,
  // and the published gap ledger must cover every open career exactly once.
  const documented=p.HISTORICAL_PLAYERS.filter(player=>player.source!=='placeholder')
  const closed=documented.filter(player=>player.internationalCareer?.finalCapYear!==undefined)
  const open=documented.filter(player=>player.internationalCareer&&player.internationalCareer.finalCapYear===undefined)
  const estimated=documented.filter(player=>!player.internationalCareer&&!player.uncapped)
  const noCaps=documented.filter(player=>player.uncapped)
  const gaps=new Map()
  // The ledger permits two empty date fields; the shared parser requires nonempty fields.
  const gapLedger=read('../../docs/international-career-gaps.csv').replace(/,(\d{4})?,(\d{4})?,([^,\r\n]+)$/gm,(_,debut,latest,id)=>','+(debut??'-')+','+(latest??'-')+','+id)
  c.readSheet('international-career-gaps.csv',gapLedger,
    'missing,nation,player,debutYear,latestKnownCapYear,playerId',([missing,nation,name,debut,latest,id],at)=>{
      const player=byPlayerId.get(id)
      assert(player && player.source!=='placeholder' && !player.uncapped && !gaps.has(id),at)
      assert.equal(name,player.name,at)
      assert.equal(debut,String(player.internationalCareer?.debutYear??'-'),at)
      assert.equal(latest,String(player.capYears?.at(-1)??player.internationalCareer?.debutYear??'-'),at)
      assert.equal(missing,debut!=='-'?'Final cap':'Debut and final cap',at)
      gaps.set(id,missing)
    })
  assert.deepEqual([...gaps.keys()].sort(),[...open,...estimated].map(player=>player.id).sort())
  assert.deepEqual([closed.length,open.length,estimated.length,noCaps.length],[8300,2838,34,170])
  assert.equal(estimated.filter(player=>player.capYears?.length).length,3)
  console.log('Career coverage verified:',{closed:closed.length,open:open.length,estimated:estimated.length,
    recordedAppearances:estimated.filter(player=>player.capYears?.length).length,uncapped:noCaps.length})
  const aliases=JSON.parse(read('historical/internationalPlayerAliases.json'))
  for(const [alias,id] of Object.entries(aliases)){
    assert(playerIds.has(alias)&&playerIds.has(id)&&!aliases[id],alias)
    assert.equal(careerEvidence[alias].debutYear,careerEvidence[id].debutYear,alias)
    assert.equal(careerEvidence[alias].finalCapYear,careerEvidence[id].finalCapYear,alias)
  }
  const roster=(id,year,competition)=>getSquadForNation(n.ALL_NATION_LIST.find(t=>t.id===id),year,competition)
  for(const [id,team,first,last] of [
    ['glb_mng_tsedenbal','mongolia',2009,2021],['glb_zim_shaya','rhodesia',1969,1969],
    ['wc_egypt_P-62813_1934','egypt',1932,1936],['wc_egypt_P-82850_1934','egypt',1934,1934],
    ['wc_egypt_P-96789_1934','egypt',1934,1936],['wc_egypt_P-13156_1934','egypt',1934,1936],
    ['wc_egypt_P-18819_1934','egypt',1934,1936],['wc_egypt_P-44834_1934','egypt',1934,1936],
    ['wc_egypt_P-78354_1934','egypt',1934,1936],['wc_egypt_P-48383_1934','egypt',1932,1934],
    ['wc_uruguay_P-58801_1970','uruguay',1964,1964],['wc_kuwait_P-39423_1982','kuwait',1982,1989],
    ['wc_south_korea_P-05606_1954','south_korea',1949,1954],['wc_north_korea_P-92121_2010','north_korea',2008,2011],
    ['m26_alg_mandi','algeria',2014,2026],['m26_civ_fofana_s','ivory_coast',2017,2026],
    ['fcaf_zam_2','zambia',2008,2024],
    ['wc_new_zealand_P-84524_2010','new_zealand',2010,2024],['tun_skhiri','tunisia',2018,2026],
    ['wc_el_salvador_P-70115_1970','el_salvador',1970,1983],['wc_sweden_P-92190_1934','sweden',1930,1932],
    ['wc_tunisia_P-69793_2018','tunisia',2016,2025],['glb_tri_molino','trinidad_tobago',2010,2025],
    ['glb_nye_al_khorabi','north_yemen',1989,1989],['glb_sym_al_khorabi','yemen',1990,1997],
    ['wc_wales_P-92761_2022','wales',2009,2025],['fafc_lbn_3','lebanon',2014,2025],
    ['wc_scotland_P-76869_1958','scotland',1956,1966],['glb_png_gunemba','papua_new_guinea',2012,2025],
    ['wal_giggs','wales',1991,2007],['fcls_eng_walker','england',2011,2025],
    ['wc_france_P-43681_2006','france',2006,2006],['wc_russia_P-85559_2014','russia',2011,2011],
  ]){
    assert.equal(careerEvidence[id].debutYear,first,id)
    assert.equal(careerEvidence[id].finalCapYear,last,id)
    assert(!roster(team,first-1).some(p=>p.id===id),id)
    assert(roster(team,last).some(p=>p.id===id),id)
    assert(!roster(team,last+1).some(p=>p.id===id),id)
  }
  for(const [team,id,year] of [
    ['switzerland','wc_switzerland_P-38800_2022',2022],['senegal','wc_senegal_P-66635_2022',2022],
    ['yugoslavia','wc_yugoslavia_P-10671_1930',1930],['peru','wc_peru_P-08526_1930',1930],
    ['cuba','wc_cuba_P-43737_1938',1938],['usa','wc_usa_P-85649_1950',1950],
  ]){
    assert(!roster(team,year).some(p=>p.id===id),id)
    // A documented reserve is eligible even if higher-ranked players fill the available slots.
    const starters=roster(team,year,'WORLD_CUP').filter(p=>p.position===byPlayerId.get(id).position && p.id!==id)
    const suspended=new Set(starters.map(p=>team+'::'+p.name))
    const reserves=getSquadForNation(n.ALL_NATION_LIST.find(t=>t.id===team),year,'WORLD_CUP',{},suspended)
    assert(reserves.some(p=>p.id===id && p.uncapped),id)
  }
  const shaya=roster('rhodesia',1969).find(p=>p.id==='glb_zim_shaya')
  assert.equal(shaya?.lastRecordedCapYear,1969)
  assert.equal(shaya.internationalCareer.capNationId,'rhodesia')
  assert(!roster('south_sudan',2025).some(p=>p.id==='fcaf_ssd_1'))
  for(const [team,id,debut,latest] of [
    ['vanuatu','glb_van_sablan',2024,2024],['egypt','wc_egypt_P-96407_1934',1928,1928],
    ['el_salvador','wc_el_salvador_P-86181_1970',1969,1970],['el_salvador','wc_el_salvador_P-28429_1970',1968,1970],
  ]){
    assert(!roster(team,debut-1).some(p=>p.id===id),id)
    const player=roster(team,debut).find(p=>p.id===id)
    assert.equal(player?.internationalCareer?.debutYear,debut,id)
    assert.equal(player.lastRecordedCapYear,latest,id)
    assert.equal(player.internationalCareer.finalCapYear,undefined,id)
  }
  const smith='wc_new_zealand_P-84524_2010'
  assert(!roster('new_zealand',2026).some(p=>p.id===smith))
  assert.equal(roster('new_zealand',2026,'WORLD_CUP').find(p=>p.id===smith)?.lastRecordedCapYear,2024)
  assert(!roster('south_yemen',1989).some(p=>p.name==='Jamal Al-Khorabi'))
  assert(roster('sweden',1934,'WORLD_CUP').some(p=>p.id==='wc_sweden_P-92190_1934'))
  assert(!roster('san_marino',2023).some(p=>p.id==='fu_smr_1'))
  assert.equal(roster('san_marino',2024).find(p=>p.id==='fu_smr_1')?.internationalCareer?.debutYear,2024)
  const shabalala=roster('eswatini',2025).find(p=>p.id==='fcaf_swz_1')
  assert.equal(shabalala?.lastRecordedCapYear,2025)
  assert(!roster('eswatini',2022).some(p=>p.id==='fcaf_swz_1'))
  assert.equal(shabalala.internationalCareer.debutYear,2023)
  assert.equal(shabalala.internationalCareer.finalCapYear,undefined)
  const tokoto=roster('cameroon',1972).find(p=>p.id==='wc_cameroon_P-34300_1982')
  assert.equal(tokoto?.lastRecordedCapYear,1982)
  assert.equal(tokoto.internationalCareer,undefined)
  assert(!roster('cameroon',1971).some(p=>p.id===tokoto.id))
  assert.equal(careerEvidence['wc_north_korea_P-47780_2010'].debutYear,2007)
  assert.equal(careerEvidence['wc_north_korea_P-56547_2010'].debutYear,2004)
  assert(!roster('uruguay',1970).some(p=>p.id==='wc_uruguay_P-58801_1970'))
  assert(roster('uruguay',1970,'WORLD_CUP').some(p=>p.id==='wc_uruguay_P-58801_1970'))
  assert(byPlayerId.get('wc_south_korea_P-18924_1986').uncapped)
  assert.equal(byPlayerId.get('wc_scotland_P-76869_1958').birthDate,'1936-11-22')
  assert.equal(byPlayerId.get('fcaf_mtn_3').nationId,'guinea_bissau')
  assert.equal(roster('papua_new_guinea',2022).filter(p=>p.name==='Alwin Komolong').length,1)
  assert(!roster('solomon_islands',2022).some(p=>p.name==='Alwin Komolong'))
  assert.equal(roster('brunei',2026).filter(p=>p.name.includes('Nyaring')).length,1)
  assert(!roster('czechoslovakia',1962).some(p=>p.name==='Vladimír Kos'))
  assert(roster('czechoslovakia',1962,'WORLD_CUP').some(p=>p.uncapped && p.name==='Vladimír Kos'))
  assert(roster('russia',2014,'WORLD_CUP').some(p=>p.id==='wc_russia_P-85559_2014'))
  assert(!roster('argentina',1990).some(p=>p.uncapped))
  assert(roster('argentina',1990,'WORLD_CUP').some(p=>p.uncapped && p.name==='Fabián Cancelarich'))
  assert.equal(roster('brazil',2026).filter(p=>p.name.startsWith('Neymar')).length,1)
  assert(!roster('brazil',2027).some(p=>p.name.startsWith('Neymar')))
  assert.equal(roster('brazil',2022,'WORLD_CUP').filter(p=>p.name.startsWith('Neymar'))[0]?.sourceId,'P-87008')
  const brazil=n.ALL_NATION_LIST.find(team=>team.id==='brazil')
  const suspendedNeymar=new Set(['brazil::Neymar Jr.'])
  assert(!getSquadForNation(brazil,2022,'WORLD_CUP',{},suspendedNeymar).some(p=>p.name.startsWith('Neymar')))
  assert.equal(careerEvidence['wc_uruguay_P-47386_2018'].debutYear,2018)
  assert.equal(careerEvidence['wc_yugoslavia_P-48250_1998'].finalCapYear,2002)
  assert.equal(careerEvidence['wc_serbia_montenegro_P-48250_2006'].debutYear,2003)
  assert(byPlayerId.get('wc_yugoslavia_P-50470_1990').uncapped)
  assert.equal(careerEvidence['wc_croatia_P-50470_2002'].debutYear,1993)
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
