import assert from 'node:assert/strict'

// Active fields after byes and walkovers. The two shared regional World Cup
// editions each exercise two zones, with different fields and round counts.
const fields = {
  WORLD_CUP:{
    UEFA:{1938:[4,20],1950:[6,13],1962:[3,2,27]},
    CAF:{1978:[4,19,12,6,3]},
    AFC:{1970:[3,4,2],1974:[6,15,6,2,2],1978:[17,2,5],1982:[6,20,4,2,4],
      2010:[36,8,20,10,2],2014:[16,30,20,10,2]},
    OFC:{1998:[6,2,6,2],2010:[9,4,4,4],2022:[1,7,4,2]},
  },
  EUROS:{UEFA:{1960:[2,16,8]}},
  AFCON:{CAF:{1986:[16,23,12],2019:[6,48],2021:[8,48],2023:[11,46],2025:[8,48]}},
  ASIAN_CUP:{AFC:{2019:[12,39,10,6,24],2023:[12,40,4,24]}},
}

export function checkRegionalRoutes(engine,createState,specs){
  let paths=0
  for(const {competition:type,year,zones} of specs){
    for(const spec of zones){
      const counts=fields[type]?.[spec.confederation]?.[year]
      if(!counts) continue
      paths++
      const {nations}=createState(year)
      for(const mode of ['HISTORICAL_DRAW','HISTORICAL_POTS','SEEDED_POTS']){
        const cup=engine.createTournament(year,type,nations,'AUTO',undefined,true,undefined,[],35,'ERA_AUTO',mode)
        let zone=cup.qualificationZones.find(z=>z.id===spec.id)
        const label=type+' '+year+' '+spec.id+' '+mode
        assert.equal(zone.zoneStageType,'REGIONAL_PATH',label)
        assert.equal(zone.totalRounds,counts.length,label)
        for(const [i,count] of counts.entries()){
          const field=zone.groups.flatMap(g=>g.nationIds)
          const entrants=[...field,...zone.byeTeamIds??[],...zone.lockedQualifiedIds??[]]
          const round=i+1
          const message=label+' R'+round
          assert.equal(zone.currentRound,round,message)
          assert.equal(new Set(entrants).size,entrants.length,message)
          assert.equal(field.length,count,message)
          assert(entrants.every(id=>nations[id]),message)
          assert.equal(engine.wantsRecordedRound(zone,round+1),false,message)
          assert.equal(zone.completedRounds?.length??0,i,message)
          for(const g of zone.groups){
            // Force alternate winners and check that a recorded draw can only
            // assign places to sides still in the competition.
            for(const m of g.matches){
              const home=g.nationIds.indexOf(m.homeId)>g.nationIds.indexOf(m.awayId)
              Object.assign(m,{played:true,homeScore:home?3:0,awayScore:home?0:3})
            }
          }
          if(round===counts.length) {
            const result=engine.extractZoneSlotOutcomes(zone,nations,year,type)
            assert.equal(result.directIds.length,zone.directSlots,message)
            assert.equal(result.icPoIds.length,zone.playoffBerths,message)
            break
          }
          const next=(recorded)=>engine.advanceQualificationZoneRound(
            {...zone,historicalDraws:{[round+1]:recorded}},nations,year,type)
          const fresh=next(false)
          const actual=next(true)
          assert.doesNotMatch(fresh.drawMethodLabel,/historical/i,message)
          if(engine.roundDrawOptions(zone,year,type).length)assert.match(actual.drawMethodLabel,/historical/i,message)
          const ids=z=>z.groups.flatMap(g=>g.nationIds).sort()
          assert.deepEqual(ids(actual),ids(fresh),message)
          if(!(type==='ASIAN_CUP' && year===2019 && round===4))
            assert(ids(actual).every(id=>entrants.includes(id)),message)
          if(type==='EUROS' && round===1){
            assert(actual.groups[7].nationIds.includes(field[1]),message)
            assert(!ids(actual).includes(field[0]),message)
          }
          if(type==='WORLD_CUP' && year===1998 && round===2)assert.equal(actual.groups.length,2)
          zone=mode==='HISTORICAL_DRAW'?actual:fresh
        }
      }
    }
  }
  assert.equal(paths,21)
  console.log(paths+' regional paths passed with alternate winners, fresh draws and archived draws.')
}
