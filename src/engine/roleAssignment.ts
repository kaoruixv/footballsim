import type {ActivePlayer,PlayerPosition} from '../types'

export function position(role:string):PlayerPosition {
  if(role==='DF'||role==='MF'||role==='FW')return role
  return role==='GK'?'GK':/B$/.test(role)?'DF':/M$/.test(role)?'MF':'FW'
}

const known=new Set(['GK','LB','CB','RB','DM','CM','AM','LM','RM','LW','RW','ST','LWB','RWB','CF'])
export function validRoles(p:ActivePlayer){
  const list=p.recordedRoles
  return list===undefined || (p.isReal&&Array.isArray(list)&&list.length>0&&
    list.every(role=>known.has(role)&&(role==='GK')===(p.position==='GK'))&&
    position(list[0])===p.position&&new Set(list).size===list.length)
}

// Only a broad record may fill a slot on unit evidence alone.
export function fitsRole(p:ActivePlayer,role:string){
  return p.recordedRoles?.includes(role)??(p.position===position(role))
}

// Rectangular Hungarian assignment. Rows are slots, columns are players.
// An unreachable augmenting path means there is no evidence-backed XI.
// Source order resolves ties deterministically without consuming match RNG.
export function assignRoles<T extends ActivePlayer>(players:readonly T[],slots:string[],
  strength:(p:T,role:string)=>number=()=>0,picks:readonly string[]=[],rows?:Map<string,number[]>){
  const n=slots.length,m=players.length
  if(m<n)return
  const rowCost=(role:string,i:number)=>players.map(p=>{
    if(!fitsRole(p,role))return Infinity
    // A manual pick outranks every automatic preference. Across eleven
    // slots, maximize exact primary fits, then secondary fits, then strength.
    const fit=!p.recordedRoles?0:p.recordedRoles[0]===role?30000:2000
    return -(fit+strength(p,role)+(picks[i]===p.id?500000:0))
  })
  // Automatic formation trials use the same players and ability function.
  // Manual selections carry slot-specific preferences and always start fresh.
  const costs=slots.map((role,i)=>{
    if(!rows||picks.length)return rowCost(role,i)
    let row=rows.get(role)
    if(!row){
      row=rowCost(role,i)
      rows.set(role,row)
    }
    return row
  })
  const u=new Float64Array(n+1),v=new Float64Array(m+1)
  const owner=new Int32Array(m+1),previous=new Int32Array(m+1)
  // Each augmenting path starts with an empty search over the same columns.
  const distance=new Float64Array(m+1),visited=new Uint8Array(m+1)
  for(let i=1;i<=n;i++){
    owner[0]=i
    let j=0
    distance.fill(Infinity)
    visited.fill(0)
    do {
      visited[j]=1
      const row=owner[j]
      let delta=Infinity,next=0
      for(let k=1;k<=m;k++)if(!visited[k]){
        const cost=costs[row-1][k-1]-u[row]-v[k]
        if(cost<distance[k]){distance[k]=cost;previous[k]=j}
        if(distance[k]<delta){delta=distance[k];next=k}
      }
      if(!Number.isFinite(delta))return
      for(let k=0;k<=m;k++){
        if(visited[k]){u[owner[k]]+=delta;v[k]-=delta}
        else distance[k]-=delta
      }
      j=next
    }while(owner[j])
    do {
      const k=previous[j]
      owner[j]=owner[k]
      j=k
    }while(j)
  }
  const starters:T[]=[]
  for(let j=1;j<=m;j++)if(owner[j])starters[owner[j]-1]=players[j-1]
  return {starters,score:v[0]}
}
