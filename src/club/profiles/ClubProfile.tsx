import {useEffect,useMemo,useState} from 'react';
import {EditionRecords} from '../../components/EditionRecords';
import {NationFlag} from '../../components/NationFlag';
import {UEFA_NATIONS} from '../../data/nations/uefa';
import {reserveIdentity} from '../../engine/club/reserveIdentity';
import {Crest} from '../Crest';
import {databaseVersion} from '../database';
import {type Squad,type Evidence} from '../contract';
import {ClubRecord} from './ClubRecord';
import {clubProfileRecord} from './model';
import {referenceGround,type Ground,type ProfileData} from './data';
import type {ProfileClub,ProfileScope} from './context';

const source=(url:string,label='Source')=><a className="text-accent-ink underline" href={url} target="_blank" rel="noreferrer">{label} ↗</a>;
const unknown='Unknown';
function GroundInfo({ground}:{ground:Ground}){
  return <div className="rounded border border-line p-2 text-xs">
    <strong className="text-sm">{ground.name}</strong>
    <p>{[ground.city,ground.country].filter(Boolean).join(', ')||'Location unknown'} · Capacity {ground.capacity?.toLocaleString()??unknown}</p>
    {ground.coordinates?<p>Approx. coordinates: {ground.coordinates.join(', ')} · {ground.coordinateSource}</p>:<p>Coordinates unknown</p>}
    {source(ground.source)}{ground.capacitySource&&<> · {source(ground.capacitySource,'Capacity source')}</>}
  </div>;
}
export function ClubProfile({club,scope,data}:{club:ProfileClub;scope:ProfileScope;data?:{data?:ProfileData;error?:boolean}}){
  const {timeline,db}=scope;
  const start=timeline?.start??scope.start;
  const record=useMemo(()=>clubProfileRecord(timeline,club.id),[timeline,club.id]);
  const profile=data?.data?.profile;
  const side=(!timeline||timeline.database===databaseVersion)?reserveIdentity(club.id):undefined;
  const owner=side?.parent;
  const parent=owner&&(timeline?.snapshot.packs.find(p=>p.clubs[owner])?.clubs[owner]??
    scope.catalogue?.competitions.flatMap(e=>e.members??[]).find(c=>c.id===owner));
  const catalogueEntries=scope.catalogue?.competitions.filter(e=>e.members?.some(c=>c.id===club.id)&&e.tier!==null);
  const assoc=profile?.association??('association' in club?club.association:scope.association);
  const nation=UEFA_NATIONS.find(n=>n.code===assoc);
  const confirmed=referenceGround(data?.data,timeline?.date??start);
  const [section,setSection]=useState('Overview');
  const [squad,setSquad]=useState<Squad|Evidence>();
  const [squadError,setSquadError]=useState(false);
  const roster=record.state?.options.realRosters?.[club.id]?.filter(p=>p.isReal&&p.source!=='generated');
  const availability=start&&(!timeline||timeline.database===databaseVersion)?profile?.squads?.[start]:undefined;
  const squadKind=record.packs.map(p=>p.clubs[club.id]?.profile?.squad).find(Boolean)??availability?.list;
  const evidenceAvailable=record.packs.some(p=>p.details.includes(club.id))||availability?.observations;
  useEffect(()=>{
    if(!db||section!=='Squad'||roster?.length||(!squadKind&&!evidenceAvailable)||!start||squad||squadError)return;
    let live=true;
    const request=squadKind?db.profileSquad(start,{id:club.id,profile:{squad:squadKind}},timeline?.database):db.profileEvidence(start,club.id,timeline?.database);
    request.then(d=>{if(live)setSquad(d)},()=>{if(live)setSquadError(true)});
    return ()=>{live=false};
  },[section,start,squadKind,evidenceAvailable,club.id,db,timeline?.database,squad,squadError,roster?.length]);
  const recent=record.played.filter(m=>m.fixture.date).slice(0,5).reverse();
  const total=record.rows.reduce((a,r)=>({played:a.played+r.played,won:a.won+r.won,drawn:a.drawn+r.drawn,lost:a.lost+r.lost,gf:a.gf+r.gf,ga:a.ga+r.ga}),{played:0,won:0,drawn:0,lost:0,gf:0,ga:0});
  const fixtureRows=(matches:typeof record.played)=>matches.length?<ul className="grid gap-2">{matches.map(({edition,fixture:f})=>{
    const home=f.home===club.id,opponent=edition.clubs[home?f.away:f.home];
    return <li key={edition.competition+'/'+edition.season+'/'+f.id} className="rounded border border-line p-2">
      <p className="text-xs text-muted">{f.date??'Date unknown'} · {record.title(edition.competition)} · {f.source==='scheduled'?(f.publishedDate?'Published fixture':'Scheduled (date/pairing may be simulated)'):f.source}</p>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-1"><span className="inline-flex min-w-0 items-center gap-1"><Crest club={opponent}/>{opponent?.name??unknown} ({home?'H':'A'})</span><strong>{f.score?(home?f.score.hg+' – '+f.score.ag:f.score.ag+' – '+f.score.hg):'vs'}</strong></div>
    </li>;
  })}</ul>:<p className="text-xs text-muted">No available records.</p>;
  return <div className="grid gap-3 pt-3">
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted">{nation&&<NationFlag nation={nation} size="xs" year={Number((timeline?.date??start??'2026').slice(0,4))}/>}<span>{nation?.name??assoc??unknown}</span><span>·</span><span>Founded {profile?.founded??unknown}</span><span>·</span><span>{confirmed?.city??profile?.city??'City unknown'}</span></div>
    {side&&<p className="text-sm"><strong>{side.kind==='youth'?'Youth team':side.kind+' team'}</strong>
      {parent&&<> · Parent club {parent.name}</>}</p>}
    <p className="text-sm"><strong>Current competition</strong> · {record.current.map(e=>record.title(e.competition)+' · '+e.season).join(', ')||catalogueEntries?.map(e=>e.title+' · '+e.season+' (snapshot membership)').join(', ')||scope.competitionTitle||'Not available in this timeline'}</p>
    {!data?<p role="status" className="text-xs text-muted">Loading identity and venue records…</p>:data.error?<p role="alert" className="text-xs text-muted">Could not load profile database. Timeline records remain available.</p>:!profile?<p className="text-xs text-muted">No supplementary identity record.</p>:(profile.identitySource||profile.identityEvidence?.length)?<p className="text-xs text-muted">{profile.identitySource&&<>{source(profile.identitySource.url,'Undated identity catalogue')} · {profile.identitySource.path}. </>}{profile.identityEvidence?.map(e=><span key={e.field}>{source(e.url,e.field==='founded'?'Founding year source':'City source')} · {e.path}. </span>)}Identity fields are not verified at the selected start.</p>:null}
    <nav aria-label="Club profile sections" className="flex flex-wrap gap-2">{['Overview','Squad','Fixtures','History','Stadium','UEFA'].map(name=><button type="button" key={name} className="fm-btn" aria-pressed={section===name} onClick={()=>setSection(name)}>{name}</button>)}</nav>
    {section==='Overview'&&<>
      <div className="rounded bg-inset p-3"><h3 className="font-bold">Recent form</h3>
      <div className="club-form mt-2" aria-label="Last five dated results">{recent.map(({edition,fixture:f})=>{const [gf,ga]=f.home===club.id?[f.score!.hg,f.score!.ag]:[f.score!.ag,f.score!.hg];const result=gf>ga?'W':gf<ga?'L':'D';return <span key={edition.competition+'/'+f.id} className={result} title={f.date}>{result}</span>})}{!recent.length&&<span className="unknown">–</span>}</div>
      <p className="mt-2 text-xs text-muted">Across loaded competitions, oldest to newest. Shootout draws count as draws.</p></div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[['Played',total.played],['Wins',total.won],['Draws',total.drawn],['Losses',total.lost],['Goals for',total.gf],['Goals against',total.ga],['Timeline honours',record.honours.length]].map(([label,n])=><div key={label} className="rounded border border-line p-2"><p className="text-xs text-muted">{label}</p><strong>{n}</strong></div>)}</div>
      <p className="text-xs text-muted">Statistics cover loaded timeline records only, not the club’s all-time record.</p>
      <h3 className="font-bold">Home ground reference</h3>{confirmed?<GroundInfo ground={confirmed}/>:<p className="text-xs text-muted">No date-verified home ground. See Stadium for undated evidence.</p>}
    </>}
    {section==='Squad'&&<><h3 className="font-bold">Dated squad reference</h3>
      {roster?.length?<><p className="text-xs text-muted">Real-player identities from the opening snapshot; not verified current registration.</p><ul className="grid gap-1 sm:grid-cols-2">{roster.map(p=><li key={p.id} className="rounded bg-inset p-2 text-xs">{p.name} · {p.position}</li>)}</ul></>:
      squad&&'evidence' in squad?<><p className="text-xs text-muted">Dated player observations, not verified registration. Later moves and unknown positions are not inferred.</p><ul className="grid gap-1 sm:grid-cols-2">{squad.evidence.map((p,i)=><li key={i} className="rounded bg-inset p-2 text-xs">{p.player} · {p.position??'Position unknown'}<span className="block text-muted">{p.lastSeen} · {p.source}{p.laterMove?' · Move reported':''}</span></li>)}</ul></>:squad?<>{[squad.seniorRegistrations,squad.gameDatabase].filter(Boolean).map((list,i)=><div key={i}><p className="text-xs text-muted">{list!.source} · {list!.date} · registration unverified</p><ul className="grid gap-1 sm:grid-cols-2">{list!.players.map((p,j)=><li key={j} className="rounded bg-inset p-2 text-xs">{p.player}</li>)}</ul></div>)}</>:
      squadError?<p role="alert">Squad data could not be loaded. <button className="fm-btn" onClick={()=>setSquadError(false)}>Retry</button></p>:(squadKind||evidenceAvailable)&&db?<p role="status">Loading squad…</p>:<p className="text-xs text-muted">{!data?"Checking availability…":"No dated squad available. No players inferred."}</p>}</>}
    {section==='Fixtures'&&<><h3 className="font-bold">Upcoming fixtures</h3>{fixtureRows(record.upcoming.slice(0,10))}<h3 className="font-bold">Previous results</h3>{fixtureRows(record.played.slice(0,10))}</>}
    {section==='History'&&<><h3 className="font-bold">Honours in this timeline</h3>{record.honours.length?<ul>{record.honours.map(e=><li key={e.competition+'/'+e.season}>{record.title(e.competition)} · {e.season}</li>)}</ul>:<p className="text-xs text-muted">No completed titles recorded in this timeline. Historical honours outside the save are unavailable.</p>}
      {record.current[0]||record.leagues.at(-1)?<ClubRecord id={club.id} state={record.state} current={(record.current[0]??record.leagues.at(-1))!} packs={record.packs}/>:<EditionRecords rows={record.rows}/>}</>}
    {section==='Stadium'&&<><h3 className="font-bold">Sourced ground history</h3>{profile?.grounds?.length?profile.grounds.map((g,i)=>{const venue=data?.data?.venues[g.venue];return venue&&<div key={g.venue+i}><p className="mb-1 text-xs font-semibold capitalize">{g.kind} · {g.from??'Start unknown'} – {g.until??(g.kind==='former'?'End unknown':'end unrecorded')}</p><GroundInfo ground={venue}/></div>}):<p className="text-xs text-muted">No verified ground history.</p>}
      {profile?.providerGrounds?.length||profile?.groundObservation?<><h3 className="font-bold">Undated stadium observations</h3><p className="text-xs text-muted">Squad headers and season catalogues may reflect a later ground or capacity. These are references, not confirmed venues at the selected date.</p>{profile.providerGrounds?.map((g,i)=><GroundInfo key={i} ground={g}/>)}{profile.groundObservation&&<p className="text-xs">{profile.groundObservation} · {source(profile.identitySource!.url,'Archived club catalogue')}</p>}</>:<p className="text-xs text-muted">No additional ground observations.</p>}</>}
    {section==='UEFA'&&<><h3 className="font-bold">UEFA coefficient history</h3>{record.coefficients?<><p className="text-sm">Settled coefficient: <strong>{record.coefficients.scores[club.id]?.toFixed(3)??unknown}</strong> · Earned points: {record.coefficients.earned[club.id]?.toFixed(3)??unknown}</p><p className="text-xs text-muted">Association minimum may apply. Missing club-year data is unknown, not zero.</p><table className="fm-data w-full text-xs"><thead><tr><th>Season</th><th>Recorded points</th></tr></thead><tbody>{[...record.coefficients.annual.entries()].sort((a,b)=>b[0]-a[0]).map(([year,s])=><tr key={year}><td>{year}/{String(year+1).slice(-2)}</td><td>{s.clubs[club.id]?.toFixed(3)??'—'}</td></tr>)}{!record.coefficients.annual.has(record.coefficients.currentYear)&&<tr><td>{record.coefficients.currentYear}/{String(record.coefficients.currentYear+1).slice(-2)} (current)</td><td>{record.coefficients.current?.clubs[club.id]?.toFixed(3)??'—'}</td></tr>}</tbody></table></>:<p>Coefficient data unavailable before selecting a timeline.</p>}</>}
  </div>;
}
