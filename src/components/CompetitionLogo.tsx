import artwork from '../data/competitionLogos.json';

const files:Readonly<Record<string,string>>=artwork;

export function CompetitionLogo({code,size=24}:{code?:string;size?:number}) {
  if(!code || !Object.hasOwn(files,code))return null;
  const file=files[code];
  return <img className="competition-logo" alt="" aria-hidden="true" decoding="async" loading="lazy"
    width={size} height={size} style={{width:size,height:size}}
    src={import.meta.env.BASE_URL+'competition-logos/'+file}/>;
}
