import assert from 'node:assert/strict'

// Audit the actual shared calendar. Isolated projections cannot detect clashes
// between a domestic league, its cup and the continental competitions.
export function auditCatalogue({packs,start,reserve,create,apply,hasFormat,leagueRulesFor,international,fixtureStatus,coverage}) {
  // This ledger measures the background-v1 pyramid. Use the same policy for
  // league eligibility as for the projection, including on selective-v9 builds.
  const rules=leagueRulesFor(start,start==='2026-01-01'?2025:2026,{domesticVersion:7,domesticPolicy:'background-v1'})
  const playable=packs.filter(p=>p.tier?Object.hasOwn(rules,p.competition):hasFormat(p.competition,start))
  const settings=Object.fromEntries(playable.map(p=>[p.competition,'background']))
  const initial=create(playable,42,settings,{reserve,historicalCutoff:start,domesticPolicy:'background-v1'})
  const final=apply(initial,{type:'advance',through:start==='2026-01-01'?'2026-12-31':'2027-06-30'})
  assert.equal(playable.length,start==='2026-01-01'?293:238)
  const bookings=new Map()
  for(const e of final.editions)for(const f of e.fixtures){
    if(f.date<start)continue
    for(const club of [f.home,f.away]){
      const slot=f.date+'/'+club
      assert(!bookings.has(slot),e.competition+' conflicts with '+bookings.get(slot)+' on '+slot)
      bookings.set(slot,e.competition)
    }
  }
  const rows=[]
  for(const p of packs){
    const code=p.competition
    const base=coverage.find(r=>r.competition===code)??{start,competition:code,season:p.season,type:'continental',
      results:p.results.length,individual:p.scheduled?.length??0,provisional:0,postponed:0,draw:p.ties?.length??0,
      coverage:p.scheduled?.length?'release':p.ties?.length?'draw-only':'no imported schedule'}
    const row={...base,generated:0,sourced:0,simulation:'archive only'}
    rows.push(row)
    if(!settings[code])continue
    const edition=s=>s.editions.find(e=>e.competition===code&&e.season===p.season)
    const opening=edition(initial),e=edition(final)
    assert(opening&&e,code)
    if(p.tier)assert.deepEqual(Object.keys(opening.clubs).sort(),Object.keys(p.clubs).sort(),code)
    const historical=new Map(p.results.map(r=>[r.id,r]))
    const rule=p.tier&&leagueRulesFor(start,Number(p.season.slice(0,4)),initial.options)[code]
    const ids=new Set()
    for(const f of e.fixtures){
      const key=[code,p.season,f.id].join('/')
      assert(!ids.has(f.id)&&f.home!==f.away&&e.clubs[f.home]&&e.clubs[f.away],key)
      ids.add(f.id)
      if(f.source==='historical'){
        const r=historical.get(f.id)
        assert(r&&f.date<start,key)
        assert.deepEqual([f.date,f.home,f.away,f.score.hg,f.score.ag,f.counts],[r.date,r.home,r.away,r.hg,r.ag,r.counts],key)
        historical.delete(f.id)
        continue
      }
      assert(f.date>=start&&!f.historicalUnknown,key)
      if(f.publishedPairing)row.sourced++
      else {
        row.generated++
        assert(!f.publishedDate,key)
        if(rule&&p.tier===1&&(f.stage==='league'||f.stage.startsWith('split-')))assert(!international(f.date,true),key)
      }
      assert(f.date<(Number(p.season.slice(0,4))+1)+(p.season.length===4?'-01-01':'-07-01'),key+' outside season')
      if(f.firstLeg){
        const first=e.fixtures.find(g=>g.id===f.firstLeg)
        assert(first&&first.date<f.date&&first.home===f.away&&first.away===f.home,key)
      }
      if(f.score)assert.match(fixtureStatus(f),f.publishedPairing?/published/:/generated/,key)
    }
    assert.equal(historical.size,0,code)
    for(const f of opening.fixtures.filter(f=>f.source==='scheduled')){
      assert(!f.score&&f.date>=start,code)
      assert.match(fixtureStatus(f),f.publishedPairing?/Published/:/Simulation/,code)
      if(rule?.winterBreak&&!f.publishedPairing&&f.stage==='league'){
        const {last,resume}=rule.winterBreak
        const year=Number(p.season.slice(0,4))
        assert(f.date<=year+'-'+last||f.date>=(year+1)+'-'+resume,code+' winter break')
      }
    }
    for(const entry of opening.table??[]){
      const record=p.standings?.[entry.club]
      if(!record)continue
      const group=opening.splits?.findIndex(ids=>ids.includes(entry.club))
      const carry=group==null?undefined:Array.isArray(rule?.split?.carry)?rule.split.carry[group]:rule?.split?.carry
      if(carry==='reset'){assert.equal(entry.played,0,code);continue}
      for(const field of ['played','won','drawn','lost','gf','ga','gd'])
        assert.equal(entry[field],record[field],code+' opening '+field)
      let points=record.points
      if(carry==='meetings-half'){
        const members=opening.splits[group]
        points=p.results.filter(r=>r.counts&&members.includes(r.home)&&members.includes(r.away)&&
          (r.home===entry.club||r.away===entry.club)).reduce((sum,r)=>
          sum+(r.hg===r.ag?1:(r.hg>r.ag)===(r.home===entry.club)?3:0),0)
      }
      if(carry==='half'||carry==='meetings-half')points=Math.ceil(points/2)
      if(carry==='floor')points=Math.floor(points/2)
      assert.equal(entry.points,points,code+' opening points')
    }
    if(opening.deferred&&rule){
      assert(!e.champion&&!e.complete&&row.generated>0,code)
      if(!rule.championship){
        assert(!opening.table&&!e.table,code)
        const rounds=new Map(),pairs=new Map()
        for(const f of e.fixtures){
          assert.equal(f.stage,'league',code)
          const seen=rounds.get(f.round)??new Set()
          assert(!seen.has(f.home)&&!seen.has(f.away),code+' double-booked round')
          seen.add(f.home).add(f.away)
          rounds.set(f.round,seen)
          const key=[f.home,f.away].sort().join('/')
          pairs.set(key,(pairs.get(key)??0)+1)
        }
        const n=Object.keys(p.clubs).length
        const roundCount=(n%2?n:n-1)*(rule.legs??2)
        assert([...rounds.values()].every(clubs=>clubs.size===2*Math.floor(n/2)),code+' partial matchday')
        assert.equal(Math.max(...rounds.keys()),roundCount,code+' final regular round')
        assert.equal(rounds.size,roundCount-Math.min(...rounds.keys())+1,code+' missing matchday')
        assert([...pairs.values()].every(n=>n<=(rule.legs??2)),code+' excess meetings')
      }
    }
    if(rule&&opening.table&&!rule.championship){
      const n=opening.table.length,legs=rule.legs??2
      const regular=opening.fixtures.filter(f=>f.stage==='league'&&f.counts)
      assert.equal(regular.length,n*(n-1)*legs/2,code+' regular season')
      const meetings=new Map()
      for(const f of regular){
        const pair=[f.home,f.away].sort().join('/')
        meetings.set(pair,(meetings.get(pair)??0)+1)
      }
      assert([...meetings.values()].every(count=>count===legs),code+' repeated pairing')
    }
    assert(e.complete||e.deferred,code+' opening season unresolved')
    row.simulation=e.deferred?(row.generated?'future only':'deferred'):'complete'
  }
  return rows.sort((a,b)=>a.competition<b.competition?-1:1)
}
