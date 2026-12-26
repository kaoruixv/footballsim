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

// A fresh opening could put both withdrawals in one tie. Keep the same
// random stream as the unrestricted draw so a repair cannot reroll other ties.
function checkAfc2010Withdrawals(engine,createState){
  const original=Math.random
  let seed=1
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  try{
    const {nations}=createState(2010)
    function opening(mode,initial,force=[]){
      seed=initial
      const t=engine.createTournament(2010,'WORLD_CUP',nations,'AUTO',undefined,true,undefined,[],35,
        'ERA_AUTO',mode,[],[],'ERA_DEFAULT',false,false,false,force.map(id=>'WORLD_CUP/2010/'+id))
      return t.qualificationZones.find(z=>z.confederation==='AFC')
    }
    const byes=z=>z.groups.filter(g=>g.nationIds.length===1)
    assert.deepEqual(byes(opening('HISTORICAL_DRAW',1)).map(g=>g.nationIds[0]),['kuwait','indonesia'])
    for(const [mode,initial] of [['SEEDED_POTS',4],['HISTORICAL_POTS',43]]){
      const unrestricted=opening(mode,initial,['guam','bhutan'])
      const afterDraw=seed
      const clash=unrestricted.groups.find(g=>g.nationIds.includes('guam')&&g.nationIds.includes('bhutan'))
      assert(clash,mode+' must exercise the double withdrawal')
      const one=opening(mode,initial,['guam'])
      assert.deepEqual(byes(one).map(g=>g.nationIds),[['guam']])
      const zone=opening(mode,initial)
      assert.equal(seed,afterDraw)
      assert.equal(zone.groups.length,19)
      assert.equal(byes(zone).length,2)
      assert.deepEqual(byes(zone).flatMap(g=>g.withdrawnIds).sort(),['bhutan','guam'])
      const active=zone.groups.flatMap(g=>g.nationIds)
      assert.equal(active.length,36)
      assert.deepEqual(new Set(active),new Set(unrestricted.groups.flatMap(g=>g.nationIds).filter(id=>!clash.nationIds.includes(id))))
      for(const [i,g] of zone.groups.entries()){
        assert.equal(g.matches.length,g.nationIds.length===1?0:2)
        if(g.matches.length) assert.deepEqual(g.nationIds,unrestricted.groups[i].nationIds)
        for(const m of g.matches) Object.assign(m,{played:true,homeScore:+(m.homeId===g.nationIds[0]),awayScore:+(m.awayId===g.nationIds[0])})
      }
      const expected=[...zone.byeTeamIds,...zone.groups.map(g=>g.nationIds[0])]
      for(const recorded of [true,false]){
        const next=engine.advanceQualificationZoneRound({...zone,historicalDraws:{2:recorded}},nations,2010,'WORLD_CUP')
        const entrants=next.groups.flatMap(g=>g.nationIds)
        assert.equal(entrants.length,8)
        assert.equal(next.byeTeamIds.length,16)
        assert.deepEqual([...entrants,...next.byeTeamIds].sort(),[...expected].sort())
      }
    }
  }finally{Math.random=original}
}

export function checkRegionalRoutes(engine,createState,specs){
  checkAfc2010Withdrawals(engine,createState)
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
