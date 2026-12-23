import {useState} from 'react'
import {Button,Choice} from './controls'
import type {Stage,Template} from './schema'
import type {Pool} from './plan'

type Props={t:Template; s:Stage; teams:Pool; change:(patch:Partial<Stage>)=>void}
export function DrawOptions({t,s,teams,change}:Props){
  const [left,first]=useState('')
  const [right,second]=useState('')
  const [moving,pick]=useState('')
  const [to,place]=useState('1')
  const names=Object.fromEntries(t.teams.map(e=>[e.id,teams[e.id]?.name??e.id]))
  const pairs=s.avoid??[]
  const valid=names[left]&&names[right]&&left!==right&&!pairs.some(pair=>pair.includes(left)&&pair.includes(right))
  const positions=[...s.positions??[],...t.teams.map(e=>e.id).filter(id=>!s.positions?.includes(id))]
  const choices={'':'Choose team',...names}
  return <>
    <details>
      <summary>Protected pairs · {pairs.length}</summary>
      <p>Keep two teams out of the same group or opening tie. A restriction applies only if both teams reach this stage.</p>
      <div className="cw-grid">
        <Choice label="First team" options={choices} value={left} set={first}/>
        <Choice label="Keep apart from" options={choices} value={right} set={second}/>
        <Button disabled={!valid||pairs.length>=128} onClick={()=>{change({avoid:[...pairs,[left,right]]});second('')}}>Protect pair</Button>
      </div>
      {pairs.map(([a,b],i)=><div className="cw-row cw-file" key={a+'/'+b}>
        <strong>{names[a]} · {names[b]}</strong>
        <Button title={'Allow '+names[a]+' and '+names[b]} onClick={()=>change({avoid:pairs.filter((_,j)=>j!==i)})}>Allow pairing</Button>
      </div>)}
    </details>
    {(s.draw==='manual'||s.draw==='ranked')&&<details>
      <summary>Order for this stage · {s.positions?.length?'Custom':'Use Teams list'}</summary>
      <p>Only qualifiers enter the draw. Changing this order leaves other stages untouched.</p>
      <div className="cw-grid">
        <Choice label="Move team" options={choices} value={moving} set={pick}/>
        <Choice label="To position" options={Object.fromEntries(positions.map((id,i)=>[i+1,(i+1)+' · '+names[id]]))} value={to} set={place}/>
        <Button disabled={!positions.includes(moving)||Number(to)>positions.length} onClick={()=>{
          positions.splice(Number(to)-1,0,...positions.splice(positions.indexOf(moving),1))
          change({positions})
        }}>Move</Button>
        <Button disabled={!s.positions?.length} onClick={()=>change({positions:[]})}>Use Teams list</Button>
      </div>
      <p>{positions.map((id,i)=>(i+1)+'. '+names[id]).join(' · ')}</p>
    </details>}
  </>
}
