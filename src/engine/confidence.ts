export type Confidence={day:number;value:number}

export function moraleAt(last:Confidence|undefined,day:number){
  return last?last.value*2**(-Math.max(0,day-last.day)/14):0
}

export function confidenceAfter(before:number,day:number,expected:number,goals:number,shootout=0,derby:boolean|number=false,progression=false):Confidence{
  const actual=goals===0?.5:goals>0?1:0
  const change=12*(actual-expected)*(typeof derby==='number'?derby:derby?1.5:1)+Math.sign(shootout)+(progression?2:0)
  return {day,value:Math.max(-30,Math.min(30,before+change))}
}

