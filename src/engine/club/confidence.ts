import {localDerby} from './locality'
import named from './rivalriesV1.json'

export type Confidence={day:number;value:number}

export function moraleAt(last:Confidence|undefined,day:number){
  return last?last.value*2**(-Math.max(0,day-last.day)/14):0
}

export function confidenceAfter(before:number,day:number,expected:number,goals:number,shootout=0,derby:boolean|number=false,progression=false):Confidence{
  const actual=goals===0?.5:goals>0?1:0
  const change=12*(actual-expected)*(typeof derby==='number'?derby:derby?1.5:1)+Math.sign(shootout)+(progression?2:0)
  return {day,value:Math.max(-30,Math.min(30,before+change))}
}

// Explicit rivalries retain their historical, stronger confidence modifier.
const rivals=new Map<string,string>()
function pair(a:string,b:string){
  rivals.set(a,b)
  rivals.set(b,a)
}
pair('43490ce67075bb9ba7c0','6423c1eec3495378ca02') // Manchester United FC vs Manchester City FC
pair('86a9ae95ecb537448aa5','7675657a08058bfbef22') // Arsenal FC vs Tottenham Hotspur FC
pair('ec6ca3cc8846aba293c5','8e03ff93e0a84c4db915') // Liverpool FC vs Everton FC
pair('46d7d20b77a55571276f','b1f24496de7bb39c9391') // FC Barcelona vs Real Madrid
pair('4ef7a4385cdd73a1d7b1','83ec789fa7d1fea23a3b') // AS Roma vs SS Lazio
pair('82e42107d39bc29bed9c','954ba60632d0430aabb2') // Rangers FC vs Celtic FC
type NamedRivalry={clubs:string[];label:string;kind:'rivalry'|'regional-derby'}
const pairKey=(a:string,b:string)=>a<b?a+'/'+b:b+'/'+a
const namedPairs=new Map((named as NamedRivalry[]).map(r=>[pairKey(r.clubs[0],r.clubs[1]),r]))
export function namedRivalry(home:string,away:string){
  return namedPairs.get(pairKey(home,away))
}
export const isRivalry=(home:string,away:string,policy?:'city-derby-v1')=>rivals.get(home)===away||
  policy==='city-derby-v1'&&!!namedRivalry(home,away)

// City inference is pinned to new saves and does not change base Elo.
export function rivalryWeight(home:string,away:string,policy?:'city-derby-v1'){
  if(isRivalry(home,away))return 1.5 // original six pairs, unchanged
  if(policy!=='city-derby-v1')return 1
  const established=namedRivalry(home,away)
  if(established)return established.kind==='rivalry'?1.5:1.3
  return localDerby(home,away)?1.2:1
}
