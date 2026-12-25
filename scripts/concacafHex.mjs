import assert from 'node:assert/strict'

// Field sizes after withdrawals, before each round kicks off. In 2014 we
// force Bahamas to win the opener, then check its withdrawal from Group C.
const sizes = new Map([
  [1998,[7,19,8,12,6]],
  [2002,[29,12,6,6,12,6]],
  [2006,[20,24,12,6]],
  [2010,[22,24,12,6]],
  [2014,[10,23,12,6]],
  [2018,[14,20,12,12,6]],
])
export function checkHexagonal(engine,createState){
  for(const [year,counts] of sizes){
    const {nations}=createState(year)
    for(const mode of ['HISTORICAL_DRAW','HISTORICAL_POTS','SEEDED_POTS']){
      const cup=engine.createTournament(year,'WORLD_CUP',nations,'AUTO',undefined,true,undefined,[],35,'ERA_AUTO',mode)
      let zone=cup.qualificationZones.find(z=>z.confederation==='CONCACAF')
      assert.equal(zone.zoneStageType,'CONCACAF_HEX',year+' '+mode)
      assert.equal(zone.totalRounds,counts.length)
      const historical=mode==='HISTORICAL_DRAW'
      const entrants=z=>[...z.groups.flatMap(g=>g.nationIds),...z.byeTeamIds??[]]
      if(year===2010)assert.equal(zone.groups.filter(g=>g.matches.length===1).length,3)
      while(zone.currentRound<zone.totalRounds){
        const round=zone.currentRound
        const options=engine.roundDrawOptions(zone,year,'WORLD_CUP')
        assert.deepEqual(options,round===counts.length-1 ? [] : [round+1])
        assert.equal(engine.wantsRecordedRound(zone,round+1),false)
        if(historical)assert.equal(zone.groups.flatMap(g=>g.nationIds).length,counts[round-1],year+' R'+round)
        for(const g of zone.groups){
          // Make the last listed side win every tie, including several upsets.
          const rank=id=>g.nationIds.indexOf(id)
          for(const m of g.matches){
            const home=rank(m.homeId)>rank(m.awayId)
            Object.assign(m,{played:true,homeScore:home?2:0,awayScore:home?0:2})
          }
        }
        const advance=(zone,recorded)=>engine.advanceQualificationZoneRound({
          ...zone,historicalDraws:{...zone.historicalDraws,[round+1]:recorded}
        },nations,year)
        const fresh=advance(zone,false)
        assert.doesNotMatch(fresh.drawMethodLabel,/historical/i)
        const next=advance(zone,true)
        assert.deepEqual(entrants(next).sort(),entrants(fresh).sort())
        assert.equal(new Set(entrants(next)).size,entrants(next).length)
        assert(entrants(next).every(id=>entrants(zone).includes(id)),year+' recalled an eliminated team')
        if(options.length)assert.match(next.drawMethodLabel,/historical/i)
        if(historical&&round===1){
          const rows=next.groups.map(g=>g.nationIds)
          if(year===1998)assert.deepEqual(rows[7],['aruba','netherlands_antilles'])
          if(year===2002)assert.deepEqual(next.byeTeamIds.slice(0,4),['belize','nicaragua','guatemala','honduras'])
          if(year===2006)assert.deepEqual(rows[0],['usa','guyana'])
          if(year===2010)assert.deepEqual(rows[0],['honduras','dominican_rep'])
          if(year===2014)assert.deepEqual(rows[2],['panama','nicaragua','dominica'])
          if(year===2018)assert.deepEqual(rows[0],['anguilla','suriname'])
        }
        if(next.currentRound===counts.length-1){
          assert.deepEqual(next.groups.map(g=>g.nationIds.length),[4,4,4])
          assert(next.groups.every(g=>g.matches.length===12))
        }
        zone=historical||round%2===0?next:fresh
      }
      assert.equal(zone.groups.length,1)
      assert.equal(zone.groups[0].nationIds.length,6)
      assert.equal(zone.groups[0].matches.length,30)
      assert.equal(zone.byeTeamIds.length,0)
      for(const g of zone.completedRounds.at(-1).groups){
        assert.deepEqual(g.officialTable.slice(0,2).map(row=>row.nationId),
          g.officialTable.filter(row=>zone.groups[0].nationIds.includes(row.nationId)).map(row=>row.nationId))
      }
    }
  }
  console.log('Six CONCACAF paths, fresh and recorded draws, alternate winners and late entries passed.')
}
