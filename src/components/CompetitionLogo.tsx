import artwork from '../data/competitionLogos.json';
import pending from '../data/competitionArtworkPending.json';
import organizers from '../data/competitionOrganizerAliases.json';
import {Shield,Trophy} from 'lucide-react';
import {useState} from 'react';

const files:Readonly<Record<string,string>>=artwork;

export function CompetitionLogo({code,size=24}:{code?:string;size?:number}) {
  const [failedFile,setFailedFile]=useState<string>();
  if(!code)return null;
  const file=Object.hasOwn(files,code)?files[code]:undefined;
  if(!file||file===failedFile){
    const kind=(pending as Record<string,string>)[code];
    const Icon=kind==='league'||(!kind&&/^[A-Z]{3}\.\d+/.test(code))?Shield:Trophy;
    return <span className="competition-logo-placeholder text-muted inline-flex shrink-0 items-center justify-center" style={{width:size,height:size}} title="Competition artwork unavailable" aria-hidden="true"><Icon size={Math.max(14,size*.72)}/></span>;
  }
  return <img className="competition-logo" alt="" aria-hidden="true" decoding="async" loading="lazy"
    width={size} height={size} style={{width:size,height:size}}
    title={organizers.includes(code)?'Organizer artwork (competition-specific logo unavailable)':undefined}
    src={import.meta.env.BASE_URL+'competition-logos/'+file} onError={()=>setFailedFile(file)}/>;
}
