import {useEffect,useState} from 'react';
import {Moon,Palette,Sun,X} from 'lucide-react';
import {Modal} from './Modal';

const preferenceKey='chronicle-pitch-theme';
const colorsKey='chronicle-pitch-colors-v1';
const previousKey=colorsKey+'-previous';
const templates={
  Stadium:['#09131e','#142434','#59e3bc','#68adff'],
  Daylight:['#eff4f6','#ffffff','#046451','#2875ce'],
  Midnight:['#101126','#202044','#b4a0ff','#72daff'],
  Gilded:['#faf8f2','#ffffff','#936709','#285881'],
  Floodlights:['#1d1138','#352055','#65f5c5','#ff80ba'],
  Forest:['#061f19','#10362b','#a7e96e','#ffbc60'],
  Clay:['#fff3e7','#fffaf5','#b23d21','#27618c'],
  Monochrome:['#101010','#232323','#ffffff','#bcbcbc'],
};
const labels=['Background','Panels','Accent','Away team'];
const channels=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
function luminance(hex:string){
  const linear=channels(hex).map(n=>n/255<=.04045?n/3294.6:((n/255+.055)/1.055)**2.4);
  return linear[0]*.2126+linear[1]*.7152+linear[2]*.0722;
}
function mix(a:string,b:string,f:number){
  const end=channels(b);
  return '#'+channels(a).map((n,i)=>Math.round(n+(end[i]-n)*f).toString(16).padStart(2,'0')).join('');
}
function readable(color:string,background:string){
  const target=luminance(background)>.179?'#000000':'#ffffff';
  const b=luminance(background)+.05;
  for(let i=0;i<=20;i++){
    const sample=mix(color,target,i/20);
    const ratio=(luminance(sample)+.05)/b;
    if(ratio>=4.5||ratio<=1/4.5) return sample;
  }
  return target;
}
const tokens=['canvas','surface','inset','raised','line','heading','ink','muted','accent','accent-hover','accent-ink'];
function paint(colors:string[]|null,light=false){
  const root=document.documentElement;
  for(const key of [...tokens.map(t=>'--color-'+t),'--home','--away','--kit','--kit-alt']) root.style.removeProperty(key);
  root.dataset.theme=light?'light':'dark';
  delete root.dataset.custom;
  if(!colors) return;
  const [canvas,panel,accent,away]=colors;
  const pale=luminance(panel)>.179;
  root.dataset.theme=pale?'light':'dark';
  root.dataset.custom='true';
  const ink=pale?'#000000':'#ffffff';
  const primary=readable(accent,'#ffffff');
  const values=[canvas,panel,mix(panel,canvas,.5),mix(panel,ink,.09),mix(panel,ink,.21),ink,
    readable(mix(panel,ink,.86),panel),readable(mix(panel,ink,.67),panel),primary,mix(primary,'#000000',.15),readable(accent,panel)];
  tokens.forEach((key,i)=>root.style.setProperty('--color-'+key,values[i]));
  root.style.setProperty('--home',readable(accent,panel));
  root.style.setProperty('--away',readable(away,panel));
  root.style.setProperty('--kit',readable(accent,'#0c1b29'));
  root.style.setProperty('--kit-alt',readable(away,'#0c1b29'));
}
function valid(value:unknown):value is string[]{
  return Array.isArray(value)&&value.length===4&&value.every(c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c));
}
let previous:string[]|null=null;
let stored:string[]|null=null;
try{
  const value=JSON.parse(localStorage.getItem(colorsKey)??'null');
  const last=JSON.parse(localStorage.getItem(previousKey)??'null');
  if(valid(last)) previous=last;
  if(valid(value)){
    stored=value;
    paint(stored);
  }
}catch{ /* Browser preferences are optional. */ }

export function ThemeToggle({compact=false}:{compact?:boolean}){
  const [light,setLight]=useState(()=>typeof document!=='undefined'&&document.documentElement.dataset.theme==='light');
  useEffect(()=>{
    const sync=()=>setLight(document.documentElement.dataset.theme==='light');
    window.addEventListener('footballsim-theme-changed',sync);
    return ()=>window.removeEventListener('footballsim-theme-changed',sync);
  },[]);
  const [draft,setDraft]=useState<string[]|null>(null);
  const [warning,setWarning]=useState(false);
  const Icon=light?Moon:Sun;
  const label=light?'Switch to dark mode':'Switch to light mode';
  function apply(colors:string[]|null,mode=light,reset=false){
    previous=reset?null:colors??stored??previous;
    paint(colors,mode);
    stored=colors;
    const theme=document.documentElement.dataset.theme!;
    setLight(theme==='light');
    window.dispatchEvent(new Event('footballsim-theme-changed'));
    setDraft(null);
    try{
      if(colors) localStorage.setItem(colorsKey,JSON.stringify(colors));
      else localStorage.removeItem(colorsKey);
      localStorage.setItem(preferenceKey,theme);
      if(previous) localStorage.setItem(previousKey,JSON.stringify(previous));
      else localStorage.removeItem(previousKey);
      setWarning(false);
    }catch{setWarning(true)}
  }
  function preview(colors:string[]){setDraft(colors);paint(colors)}
  function cancel(){paint(stored,light);setDraft(null)}
  return <>
    <button type="button" className="fm-btn" onClick={()=>apply(previous&&(luminance(previous[1])>.179)!==light?previous:null,!light)} title={label} aria-label={label}>
      <Icon size={15}/>{!compact&&label}
    </button>
    <button className="fm-btn" title="Interface colors" aria-label="Interface colors"
      onClick={()=>setDraft(stored??(light?templates.Daylight:templates.Stadium))}><Palette size={16}/></button>
    {warning&&<small role="status">Colors apply to this tab only.</small>}
    {draft&&<Modal title="Interface colors" onClose={cancel}>
      <div className="palette-sheet sheet">
        <div className="sheet-title"><h2>Interface colors</h2><button className="fm-btn" onClick={cancel} aria-label="Cancel preview"><X size={16}/></button></div>
        <div className="sheet-body">
          <div className="palette-grid">{Object.entries(templates).map(([name,colors])=>
            <button key={name} aria-pressed={draft.join()===colors.join()} onClick={()=>preview(colors)}>
              <span>{colors.map((color,i)=><i key={i} style={{background:color}}/>)}</span>{name}
            </button>)}</div>
          <div className="palette-grid">{labels.map((name,i)=><label key={name}>
            <input type="color" value={draft[i]} onChange={e=>preview(draft.map((c,j)=>j===i?e.target.value:c))}/>
            {name}
          </label>)}</div>
          <p className="text-muted text-xs">Preview updates live. Text and button colors adjust for contrast. Colors stay in this browser, separate from saves.</p>
          {(luminance(draft[0])>.179)!==(luminance(draft[1])>.179)&&<p role="alert">Use a similar brightness for background and panels.</p>}
          <div className="flex flex-wrap gap-2">
            <button className="fm-btn" onClick={()=>apply(null,false,true)}>Reset</button>
            {previous&&!stored&&<button className="fm-btn" onClick={()=>preview(previous!)}>Last palette</button>}
            <button className="fm-btn ml-auto" onClick={cancel}>Cancel</button>
            <button className="fm-btn fm-btn-primary" disabled={(luminance(draft[0])>.179)!==(luminance(draft[1])>.179)} onClick={()=>apply(draft)}>Apply colors</button>
          </div>
        </div>
      </div>
    </Modal>}
  </>;
}
