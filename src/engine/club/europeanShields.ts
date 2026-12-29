import {type Calendar,season,warning,editionKey,day} from './calendar'
import {shuffle} from './match'
import {domesticAwards,domesticOrder} from './pathways'
import {finalOpponent,supercupField} from './registryCups'
import type {Edition,Pack,Start} from './types'

type Editions=Map<string,Edition>
type Shield={
  title:string
  on:string
  double:'runner-up'|'cup-finalist'|'defer'
  direct:boolean
  calendar?:'summer'
  home?:boolean
  extra?:string
}

// The dates below are projected windows, never published fixtures. See the
// dated evidence and exceptions in research/cups160/europeanShields.md.
const shields:Record<string,Shield>={
  'ALB.Supercup':{title:'Superkupa e Shqipërisë',on:'12-22',double:'cup-finalist',direct:true},
  'AND.Supercup':{title:'Supercopa d’Andorra',on:'09-06',double:'defer',direct:true},
  'ARM.Supercup':{title:'Armenian Super Cup',on:'03-12',double:'cup-finalist',direct:true},
  'BEL.Supercup':{title:'Belgian Super Cup',on:'07-31',double:'cup-finalist',direct:true,home:true},
  'BUL.Supercup':{title:'Supercup of Bulgaria',on:'02-03',double:'runner-up',direct:true},
  'CYP.Supercup':{title:'Cyprus Super Cup',on:'09-03',double:'cup-finalist',direct:true},
  'EST.Supercup':{title:'Eesti Superkarikas',on:'02-21',double:'defer',direct:true,calendar:'summer'},
  'GIB.PepeReyes':{title:'Pepe Reyes Cup',on:'08-23',double:'runner-up',direct:true},
  'GEO.Supercup':{title:'Slava Metreveli Super Cup',on:'06-27',double:'defer',direct:true,calendar:'summer'},
  'GRE.Supercup':{title:'Greek Super Cup',on:'08-12',double:'cup-finalist',direct:true},
  'ISL.Supercup':{title:'Meistarakeppni KSÍ',on:'03-29',double:'runner-up',direct:true,calendar:'summer',extra:'ISL.2'},
  'ISR.Supercup':{title:'Champion of Champions',on:'07-16',double:'runner-up',direct:true,home:true},
  'LTU.Supercup':{title:'LFF Supertaurė',on:'02-16',double:'runner-up',direct:true,calendar:'summer'},
  'LVA.Supercup':{title:'Latvijas Superkauss',on:'02-28',double:'defer',direct:true,calendar:'summer'},
  'MLT.Supercup':{title:'Malta Super Cup',on:'09-07',double:'runner-up',direct:false},
  'POL.Supercup':{title:'Superpuchar Polski',on:'07-16',double:'cup-finalist',direct:true,home:true},
  'POR.Supercup':{title:'Supertaça Cândido de Oliveira',on:'08-02',double:'cup-finalist',direct:false,extra:'POR.2'},
  'ROU.Supercup':{title:'Supercupa României',on:'07-12',double:'runner-up',direct:true,home:true},
  'SMR.Supercup':{title:'Supercoppa Sammarinese',on:'08-26',double:'cup-finalist',direct:false},
  'TUR.Supercup':{title:'Süper Kupa',on:'08-07',double:'cup-finalist',direct:false}
}
export const europeanShields=Object.fromEntries(Object.entries(shields).map(([code,rule])=>{
  const host=code.split('.')[0]
  return [code,{title:rule.title,calendar:rule.calendar??'winter' as const,category:'supercup' as const,
    from:[host+'.1',host+'.Cup',...(rule.extra?[rule.extra]:[])]}]
}))

// Seeds are exact dated club IDs. A projected window must never reserve a
// calendar slot or carry a published-date flag.
type Opening={start:Start,year:number,ids:string[],dates?:string[]}
const jan='2026-01-01',jul='2026-07-01'
const fields:Record<string,Opening[]>={
  'ALB.Supercup':[{start:jul,year:2026,ids:['b07bf07138f8c5fdbfcb','6ce2c2f186c6ccf01298']}],
  'AND.Supercup':[{start:jul,year:2026,ids:['82544556c9d4fd297149','b09dff4436d4cddef7fd']}],
  'ARM.Supercup':[
    {start:jan,year:2025,ids:['2f9bbe76a595cf5e5d34','0d43906e55aca2a96df9']},
    {start:jul,year:2026,ids:['0d43906e55aca2a96df9','2f9bbe76a595cf5e5d34']}
  ],
  'BEL.Supercup':[{start:jul,year:2026,ids:['779d35502e3e78ccd05d','e6387e79ccb4f43f501f'],dates:['2026-07-31']}],
  'BUL.Supercup':[
    {start:jan,year:2025,ids:['774e170cd2d513145bf5','3373162bf93ea2b759de'],dates:['2026-02-03']},
    {start:jul,year:2026,ids:['3373162bf93ea2b759de','00e7e3273bc254f7d244']}
  ],
  'CYP.Supercup':[{start:jul,year:2026,ids:['92c69f8cb834d9354563','83e055b2895b5df4d0f7']}],
  'EST.Supercup':[{start:jan,year:2026,ids:['70271b19242b9ac5c75f','e0f046d821b9fe870367']}],
  'GIB.PepeReyes':[{start:jul,year:2026,ids:['e1ed74199d1550e07e6b','70752abd0002ebdf706e']}],
  'GRE.Supercup':[
    {start:jan,year:2025,ids:['276ae1e2e25804dc4ed8','42c3bff51009a25cba71'],dates:['2026-01-03']},
    {start:jul,year:2026,ids:['71e77fd69d44e46aa57d','42c3bff51009a25cba71'],dates:['2026-08-12']}
  ],
  'ISL.Supercup':[{start:jan,year:2026,ids:['740828790f32250e8b90','6e0b9f99dd222d025354']}],
  'ISR.Supercup':[{start:jul,year:2026,ids:['a871b4db7be84320bb2e','40e0f34d64e27e60dfe9']}],
  'LTU.Supercup':[{start:jan,year:2026,ids:['8eb3412d14c1c133f56a','cb6d7966468d639231e2']}],
  'LVA.Supercup':[{start:jan,year:2026,ids:['33e05fa611f04c7edcf9','ec2dcf4e380aa5096472'],dates:['2026-02-28']}],
  'MLT.Supercup':[
    {start:jan,year:2025,ids:['36a098add88f27e6ec7b','87a10af4dccd690591ee']},
    {start:jul,year:2026,ids:['015e7abed1bedaf2286b','3908e3cf6313a8cb9933']}
  ],
  'POL.Supercup':[{start:jul,year:2026,ids:['1a3044ec1f3f171ad3ec','3d29635c396716f763b5'],dates:['2026-07-16']}],
  'POR.Supercup':[{start:jul,year:2026,ids:['f35c785288b0e331cbf2','386b055db1b6760fe1f1']}],
  'ROU.Supercup':[{start:jul,year:2026,ids:['97531ddb266c07209636','60af3e1139a2f01b2359'],dates:['2026-07-12']}],
  'SMR.Supercup':[{start:jul,year:2026,ids:['5468d769c7e79f9dd642','9fe248d15931bd5bea2e']}],
  'TUR.Supercup':[
    {start:jan,year:2025,ids:['fd70402c70bd593edf39','be9f39d456b221b98262','e68b95fd7e80cb4e49f9','74b72e67bdb273a9ef1d'],dates:['2026-01-05','2026-01-06','2026-01-10']},
    {start:jul,year:2026,ids:['fd70402c70bd593edf39','9ff6604a6e57070261f8','be9f39d456b221b98262','e68b95fd7e80cb4e49f9']}
  ]
}

export function europeanShieldReservations(start:Start,packs:Pack[]){
  return packs.flatMap(p=>{
    if(p.competition==='GEO.Supercup'&&start===jul)return georgianSemis.map(({home,away})=>({home,away,date:jul}))
    const row=fields[p.competition]?.find(f=>f.start===start)
    return row?.dates?.slice(0,row.ids.length/2).map((date,i)=>({home:row.ids[2*i],away:row.ids[2*i+1],date}))??[]
  })
}

// TFF §2.3. Overlaps with the top three change the actual semifinal
// opponents as well as which league places pass down.
function turkishSemis(league:string[],winner:string,loser:string){
  const [first,second,third,fourth]=league
  if(!fourth||!winner||!loser)return []
  if([winner,loser].includes(first)&&[winner,loser].includes(second))return [first,fourth,second,third]
  if(first===winner)return [first,loser,second,loser===third?fourth:third]
  if(first===loser)return [first,winner===third?fourth:third,winner,second]
  if(second===winner)return [first,loser,winner,loser===third?fourth:third]
  if(second===loser)return [first,loser,winner,winner===third?fourth:third]
  return [first,loser,winner,second]
}

// The July snapshot includes only the 27 June scores. The medal matches
// on the day of the start remain playable, including the third-place tie.
const georgianSemis=[
  {home:'b885802e538d97e04027',away:'27faea72c3fb5c22251e',hg:1,ag:0},
  {home:'b2ddf0c7ceed23c913db',away:'f1dd31723c89ba103512',hg:0,ag:1}
]
function georgianShield(cal:Calendar,e:Edition,year:number,prior:Editions){
  const exact=year===2026&&cal.input.start===jul
  // Summer cups run before the European draw. Reuse the nomination policy
  // without writing movements or filling missing evidence by rating.
  let field:string[]=[]
  if(year===2026)field=georgianSemis.flatMap(m=>[m.home,m.away])
  else if(prior.get('GEO.1')?.complete&&prior.get('GEO.Cup')?.complete){
    const order=domesticOrder(cal.input.start,cal.input.options,[],year)
    const {awards}=domesticAwards(cal,prior,order,year,true)
    field=awards.filter(a=>a.host==='GEO').map(a=>a.id)
  }
  if(field.length!==4||new Set(field).size!==4||field.some(id=>!cal.clubs[id]||cal.clubs[id].placeholder)){
    e.deferred=true
    warning(e,'Requires four distinct Georgian UEFA qualifiers.')
    return e
  }
  if(!exact)warning(e,'Provisional dates and draw among the four Georgian European entrants.')
  const ids=exact?field:shuffle([...field].sort(),cal.input.seed,editionKey(e)+'/SF')
  const semis=[0,1].map(i=>{
    const home=ids[i*2],away=ids[i*2+1]
    if(!exact)return cal.tie(e,'SF',home,away,year+'-06-27',1,false,'SF.'+(i+1),undefined,true)
    const {hg,ag}=georgianSemis[i]
    const winner=hg>ag?home:away
    cal.game(e,{home,away,stage:'SF',date:'2026-06-27',leg:1,tie:'SF.'+(i+1),deciding:true,
      directKicks:true,source:'historical',score:{hg,ag},winner},undefined,true)
    return {winner,loser:winner===home?away:home}
  })
  const [a,b]=semis
  if(!a||!b)return e
  const play=(stage:string,home:string,away:string,neutral:boolean)=>
    cal.game(e,{home,away,stage,neutral,tie:stage+'.1',leg:1,deciding:true,directKicks:true,date:year+'-07-01',
      ...(exact?{publishedDate:true as const,publishedPairing:true as const}:{})},undefined,exact).winner
  const bronze=play('third-place',a.loser,b.loser,false)
  const champion=play('final',a.winner,b.winner,true)
  if(bronze&&champion){e.champion=champion;e.complete=true}
  return e
}

export function europeanShield(cal:Calendar,p:Pack,year:number,_current:Editions,prior:Editions,_entries:Set<string>){
  const code=p.competition,rule=shields[code]
  const e=cal.open(code,p.title,rule.calendar?String(year):season(year),[])
  if(code==='GEO.Supercup')return georgianShield(cal,e,year,prior)
  const [leagueCode,cupCode]=europeanShields[code].from
  const opening=fields[code].find(f=>f.start===cal.input.start&&f.year===year)
  const four=code==='TUR.Supercup'&&year<=2026
  const date=opening?.dates?.[0]??(code==='MLT.Supercup'&&year===2025?'2026-02-10':
    four?(year+1)+'-01-05':(rule.calendar||rule.on>='07-01'?year:year+1)+'-'+rule.on)
  if(date<cal.input.start){
    e.deferred=true
    warning(e,'Earlier edition closed at this start. No historical trophy inferred.')
    return e
  }
  let field=opening?.ids
  if(!field){
    const league=prior.get(leagueCode)
    // Estonia's spring opener draws from the last finished winter cup,
    // not the later final of the edition in progress.
    const cup=code==='EST.Supercup'
      ? cal.editions.find(c=>c.competition===cupCode&&c.season===season(year-2))
      : prior.get(cupCode)
    if(league?.complete&&league.champion&&cup?.complete&&cup.champion){
      const ranked=[league.champion,...(league.table??[]).map(r=>r.club).filter(id=>id!==league.champion)]
      field=four?turkishSemis(ranked,cup.champion,finalOpponent(cup)??''):
        supercupField(ranked,cup.champion,rule.double,finalOpponent(cup))
    }
  }
  if(!field||field.length!==(four?4:2)||new Set(field).size!==field.length||field.some(id=>!cal.clubs[id]||cal.clubs[id].placeholder)){
    e.deferred=true
    warning(e,'Requires verified titleholders, eligible replacement and stable entrant IDs. No substitute selected.')
    return e
  }
  if(!opening?.dates)warning(e,opening?'Verified qualifiers. Match dates projected.':'Provisional edition. Prior league and cup outcomes determine entrants. Dates projected.')
  for(const id of field)cal.add(e,id)
  function play(home:string,away:string,stage:string,index:number,projected:string){
    const exact=opening?.dates?.[index]
    return cal.game(e,{home,away,stage,date:exact??projected,tie:stage+'.'+(index+1),leg:1,
      neutral:!rule.home,deciding:true,directKicks:rule.direct&&!(code==='GRE.Supercup'&&year===2025),
      ...(opening&&(stage!=='final'||!four)?{publishedPairing:true as const}:{}),
      ...(exact?{publishedDate:true as const}:{})},undefined,!!exact).winner
  }
  let [home,away]=field
  if(four){
    const first=play(field[0],field[1],'SF',0,date)
    const second=play(field[2],field[3],'SF',1,day(date,1))
    if(!first||!second)return e
    home=first
    away=second
  }
  const champion=play(home,away,'final',four?2:0,four?day(date,5):date)
  if(champion){e.champion=champion;e.complete=true}
  return e
}
