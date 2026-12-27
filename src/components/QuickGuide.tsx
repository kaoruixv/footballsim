import {useState} from 'react'
import {CircleHelp,X} from 'lucide-react'
import {Modal} from './Modal'

const national=[
  ['Start a timeline','Choose a start year or scenario, review the participating nations and launch the simulation.'],
  ['Prepare the team','Open Squad & tactics for a team. Review the lineup and bench, then use Tactics to adjust instructions before saving.'],
  ['Follow a match','Watch a fixture to follow the action. Pause or jump to the next highlight, then open the match report.'],
  ['Try another outcome','For eligible results, Regen Full Result can change the score. Regen Stats for Score keeps the chosen score and generates a new report.']
]
const clubs=[
  ['Choose your leagues','Big five leagues adds five top flights. Big five pyramids includes their lower leagues. Choose Detailed for squads and tactics. Save a selection under League presets. On mobile, tap Saved presets to load it for the same start snapshot.'],
  ['Find a competition','Choose a competition and pin it for quick access on this device. Use Manage pins to change the order or remove a shortcut.'],
  ['Choose what advances','Open Matches to play a round in one competition. Calendar controls advance every competition. Advance calendar stops before the selected date’s fixtures. Play through date includes them.'],
  ['Prepare for kickoff','Start simulation and open an upcoming match in a Detailed competition. Choose Squad & tactics, select a team and save your plan before playing.'],
  ...national.slice(2)
]

export function QuickGuide({mode='national',rail=false}:{mode?:'national'|'clubs'|'combined';rail?:boolean}){
  const [step,setStep]=useState<number|null>(null)
  const pages=mode==='national'?national:mode==='clubs'?clubs:[
    ...clubs.slice(0,2),
    ['Use the shared calendar','Season timeline shows club and international fixtures together. Calendar controls advance both. National competitions opens the full national view within this save.'],
    ...clubs.slice(2)]
  return <>
    <button type="button" className={rail?'':'fm-btn'} onClick={()=>setStep(0)}><CircleHelp size={16}/>Tutorial</button>
    {step!==null&&<Modal className="sheet" title="Tutorial" onClose={()=>setStep(null)}>
      <div className="sheet-title"><strong>{mode==='national'?'National':mode==='clubs'?'Clubs':'Club + National'} · {step+1} / {pages.length}</strong>
        <button className="fm-btn" aria-label="Close tutorial" onClick={()=>setStep(null)}><X size={20}/></button></div>
      <div className="sheet-body">
        <label className="grid gap-1 text-xs font-semibold">Jump to topic
          <select className="fm-control min-h-11 w-full" value={step} onChange={e=>setStep(Number(e.target.value))}>
            {pages.map(([title],index)=><option key={title} value={index}>{index+1}. {title}</option>)}
          </select>
        </label>
        <div aria-live="polite"><h2>{pages[step][0]}</h2><p className="mt-2">{pages[step][1]}</p></div>
        <div className="flex justify-between gap-2">
          <button className="fm-btn" disabled={!step} onClick={()=>setStep(step-1)}>Previous</button>
          <button className="fm-btn fm-btn-primary" onClick={()=>setStep(step+1===pages.length?null:step+1)}>{step+1===pages.length?'Finish':'Next'}</button>
        </div>
      </div>
    </Modal>}
  </>
}
