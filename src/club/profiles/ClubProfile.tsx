import {clubLocality} from '../../engine/club/locality'
import {Schedule} from './Schedule'
import {matchFormResult} from '../recentForm'
import {matchControls} from '../matchControls'
import {deferredView} from '../../components/deferredView';
import {ClubSquad} from './ClubSquad';
import {ColumnSorting} from '../../components/ColumnSort'
import {useEffect,useMemo,useState} from 'react';
import {EditionRecords} from '../../components/EditionRecords';
import {NationFlag} from '../../components/NationFlag';
import {modernAssociation} from '../../data/nations';
import {AssociationLink,ClubLink,CompetitionLink,GroundLink} from './context';
import {reserveIdentity} from '../../engine/club/reserveIdentity';
import {databaseVersion} from '../database';
import {type Squad,type Evidence} from '../contract';
import {ClubRecord} from './ClubRecord';
import {ClubReputation} from './ClubReputation';
import {clubProfileRecord} from './model';
import {recordedVenue,squadAtStart,referenceGround,type Ground,type ProfileData} from './data';
import type {ProfileClub,ProfileScope} from './context';

const ProfileMatch=deferredView(()=>import('../ClubMatch').then(m=>m.ClubMatchCentre));
const source=(url:string,label='Source')=><a className="text-accent-ink underline" href={url} target="_blank" rel="noreferrer">{label} ↗</a>;
const unknown='Unknown';
function GroundInfo({ground}:{ground:Ground}){
  return <div className="rounded border border-line p-2 text-xs">
    <strong className="text-sm"><GroundLink ground={ground}/></strong>
    <p>{[ground.city??ground.listedLocation,ground.country].filter(Boolean).join(', ')||'Location unknown'} · Capacity {ground.capacity?.toLocaleString()??unknown}</p>
    {ground.coordinates?<p>Approx. coordinates: {ground.coordinates.join(', ')} · {ground.coordinateSource?.startsWith('https://')?source(ground.coordinateSource,'Coordinate source'):ground.coordinateSource}</p>:<p>Coordinates unknown</p>}
    {ground.referenceEdition&&<p>Listed edition: {ground.referenceEdition}</p>}
    {ground.referenceDate&&<p>Observation: {ground.referenceDate}</p>}
    {ground.referenceScope&&<p>{ground.referenceScope}</p>}
    {source(ground.source)}{ground.capacitySource&&<> · {source(ground.capacitySource,'Capacity source')}</>}
  </div>;
}
export function ClubProfile({club,scope,data}:{club:ProfileClub;scope:ProfileScope;data?:{data?:ProfileData;error?:boolean}}){
  const {timeline,db}=scope;
  const start=timeline?.start??scope.start;
  const reputationStart=timeline?.combinedStart??timeline?.snapshot.simulation?.state.options.historicalCutoff??scope.openingDate??start;
  const record=useMemo(()=>clubProfileRecord(timeline,club.id),[timeline,club.id]);
  const profile=data?.data?.profile;
  const locality=clubLocality(club.id);
  const side=(!timeline||timeline.database===databaseVersion)?reserveIdentity(club.id):undefined;
  const owner=side?.parent;
  const parent=owner&&(timeline?.snapshot.packs.find(p=>p.clubs[owner])?.clubs[owner]??
    scope.catalogue?.competitions.flatMap(e=>e.members??[]).find(c=>c.id===owner));
  const publishedSquad=squadAtStart(profile,start);
  const catalogueEntries=scope.catalogue?.competitions.filter(e=>e.members?.some(c=>c.id===club.id)&&e.tier!==null);
  const assoc=profile?.association??('association' in club?club.association:scope.association);
  const nation=modernAssociation(assoc);
  const confirmed=referenceGround(data?.data,timeline?.date??start);
  const references=[...(profile?.regionalGrounds??[]),...(profile?.providerGrounds??[])];
  const overviewGround=references.find(g=>(g.city||g.listedLocation)&&g.capacity)??references.find(g=>g.city||g.listedLocation)??references[0];
  const locationObservation=profile?.locationObservations?.[0];
  const listedGroundLocation=confirmed?.city??overviewGround?.city??overviewGround?.listedLocation;
  const [selection,select]=useState<{code:string;season:string;match:string}>()
  const setSelected=({edition,fixture}:(typeof record.played)[number])=>select({code:edition.competition,season:edition.season,match:fixture.id})
  const edition=record.editions.find(e=>e.competition===selection?.code&&e.season===selection.season)
  const fixture=edition?.fixtures.find(f=>f.id===selection?.match)
  const active=edition&&record.state&&record.latest.get(edition.competition)===edition.season&&
    !edition.deferred&&timeline?.settings[edition.competition]!=='database-only'
  const [section,setSection]=useState('Overview');
  const [showEvidence,setShowEvidence]=useState(false);
  const [squad,setSquad]=useState<Squad|Evidence>();
  const [squadError,setSquadError]=useState(false);
  const roster=record.state?.options.realRosters?.[club.id]?.filter(p=>p.isReal&&p.source!=='generated');
  const availability=start&&(!timeline||timeline.database===databaseVersion)?profile?.squads?.[start]:undefined;
  const squadKind=record.packs.map(p=>p.clubs[club.id]?.profile?.squad).find(Boolean)??availability?.list;
  const evidenceAvailable=record.packs.some(p=>p.details.includes(club.id))||availability?.observations;
  const activeRoster=showEvidence?undefined:roster;
  const listKind=showEvidence?undefined:squadKind;
  useEffect(()=>{
    if(!db||section!=='Squad'||activeRoster?.length||(!listKind&&!evidenceAvailable)||!start||squad||squadError)return;
    let live=true;
    const request=listKind?db.profileSquad(start,{id:club.id,profile:{squad:listKind}},timeline?.database):db.profileEvidence(start,club.id,timeline?.database);
    request.then(d=>{if(live)setSquad(d)},()=>{if(live)setSquadError(true)});
    return ()=>{live=false};
  },[section,start,listKind,evidenceAvailable,club.id,db,timeline?.database,squad,squadError,activeRoster?.length]);
  const recent=record.played.filter(m=>m.fixture.date).slice(0,5).reverse();
  const total=record.rows.reduce((a,r)=>({played:a.played+r.played,won:a.won+r.won,drawn:a.drawn+r.drawn,lost:a.lost+r.lost,gf:a.gf+r.gf,ga:a.ga+r.ga}),{played:0,won:0,drawn:0,lost:0,gf:0,ga:0});
  const fixtureRows=(matches:typeof record.played)=>matches.length?<ul className="grid gap-2">{matches.map(({edition,fixture:f})=>{
    const home=f.home===club.id,opponent=edition.clubs[home?f.away:f.home];
    const recorded=recordedVenue(profile,edition.competition,f);
    const venue=home&&!f.neutral?referenceGround(data?.data,f.date):undefined;
    return <li key={edition.competition+'/'+edition.season+'/'+f.id} className="rounded border border-line p-2">
      <p className="text-xs text-muted">{f.date??'Date unknown'} · <CompetitionLink code={edition.competition} season={edition.season} label={record.title(edition.competition)}/> · {f.source==='scheduled'?(f.publishedDate?'Published fixture':'Scheduled (date/pairing may be simulated)'):f.source}</p>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-1"><span className="inline-flex min-w-0 items-center gap-1"><ClubLink club={opponent}/> ({f.neutral?'N':home?'H':'A'})</span><strong>{f.score?(home?f.score.hg+' – '+f.score.ag:f.score.ag+' – '+f.score.hg):'vs'}</strong></div>
      <button type="button" className="fm-btn mt-1" onClick={()=>setSelected({edition,fixture:f})}
        aria-label={'Match details · '+(opponent?.name??unknown)+' · '+(f.date??'Date unknown')}>Match details</button>
      {recorded?<p className="text-xs">Match venue · {source(recorded.source,recorded.name)}</p>:venue&&<p className="text-xs text-muted">Home ground reference · <GroundLink ground={venue}/> · Match venue unconfirmed</p>}
    </li>;
  })}</ul>:<p className="text-xs text-muted">No available records.</p>;
  return <div className="grid gap-3 pt-3">
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted"><AssociationLink code={assoc} label={nation?.name??assoc??unknown}><span className="inline-flex items-center gap-2">{nation&&<span aria-hidden="true"><NationFlag nation={nation} size="xs" year={Number((timeline?.date??start??'2026').slice(0,4))}/></span>} {nation?.name??assoc??unknown}</span></AssociationLink><span>·</span><span>Founded {profile?.founded??unknown}</span><span>·</span><span>{profile?.city??locality?.city??(locationObservation?'Listed club location: '+locationObservation.location:listedGroundLocation?'Listed ground location: '+listedGroundLocation:'City unknown')}</span>{locality?.region&&locality.region!==locality.city&&<><span>·</span><span>{locality.regionKind==='travel-area'?'Travel area: ':locality.regionKind==='federation'?'Regional federation: ':''}{locality.region}</span></>}</div>
    {side&&<p className="text-sm"><strong>{side.kind==='youth'?'Youth team':side.kind+' team'}</strong>
      {parent&&<> · Parent club <ClubLink club={parent} crest={false}/></>}</p>}
    <p className="text-sm"><strong>Current competition</strong> · {record.current.length?record.current.map((e,i)=><span key={e.competition}>{i?', ':''}<CompetitionLink code={e.competition} season={e.season} label={record.title(e.competition)}/> · {e.season}</span>):catalogueEntries?.length?catalogueEntries.map((e,i)=><span key={e.competition}>{i?', ':''}<CompetitionLink code={e.competition} season={e.season} label={e.title}/> · {e.season} (snapshot membership)</span>):scope.competitionTitle?<CompetitionLink code={scope.competition} label={scope.competitionTitle}/>:'Not available in this timeline'}</p>
    {!data?<p role="status" className="text-xs text-muted">Loading identity and venue records…</p>:data.error?<p role="alert" className="text-xs text-muted">Could not load profile database. Timeline records remain available.</p>:!profile?<p className="text-xs text-muted">No supplementary identity record.</p>:(profile.identitySource||profile.identityEvidence?.length)?<p className="text-xs text-muted">{profile.identitySource&&<>{source(profile.identitySource.url,'Undated identity catalogue')} · {profile.identitySource.path}. </>}{profile.identityEvidence?.map(e=><span key={e.field}>{source(e.url,e.field==='founded'?'Founding year source':'City source')} · {e.path}. </span>)}Identity fields are not verified at the selected start.</p>:null}
    <nav aria-label="Club profile sections" className="flex flex-wrap gap-2">{['Overview','Squad','Fixtures','History','Stadium','UEFA'].map(name=><button type="button" key={name} className="fm-btn" aria-pressed={section===name} onClick={()=>setSection(name)}>{name}</button>)}</nav>
    {section==='Overview'&&<>
      <ClubReputation id={club.id} start={reputationStart}/>
      <div className="rounded bg-inset p-3"><h3 className="font-bold">Recent form</h3>
      <div className="club-form mt-2" aria-label="Last five dated results">{recent.map(({edition,fixture:f})=>{const result=matchFormResult(f.score!,f.home===club.id);return <span key={edition.competition+'/'+f.id} className={result} title={f.date}>{result}</span>})}{!recent.length&&<span className="unknown">–</span>}</div>
      <p className="mt-2 text-xs text-muted">Across loaded competitions, oldest to newest. Shootouts decide W/L only when the individual match is drawn.</p>
      {recent.length>0&&<details className="mt-2 text-sm"><summary className="cursor-pointer">Results behind this form</summary>{fixtureRows(recent)}</details>}</div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[['Played',total.played],['Wins',total.won],['Draws',total.drawn],['Losses',total.lost],['Goals for',total.gf],['Goals against',total.ga],['Timeline honours',record.honours.length]].map(([label,n])=><div key={label} className="rounded border border-line p-2"><p className="text-xs text-muted">{label}</p><strong>{n}</strong></div>)}</div>
      <p className="text-xs text-muted">Statistics cover loaded timeline records only, not the club’s all-time record.</p>
      <h3 className="font-bold">Home ground reference</h3>{confirmed?<GroundInfo ground={confirmed}/>:<>{overviewGround?<><GroundInfo ground={overviewGround}/><p className="text-xs text-muted">Listed stadium reference; use and capacity not verified for the selected date. See Stadium for other observations.</p></>:profile?.groundObservation?<p className="text-sm">{profile.groundObservation} · {profile.identitySource&&source(profile.identitySource.url,'Archived club catalogue')}<br/>Capacity and dates unknown.</p>:<p className="text-xs text-muted">No sourced home ground available.</p>}{locationObservation&&<p className="text-xs text-muted">Listed club location: {locationObservation.location} · {source(locationObservation.source)}</p>}</>}
    </>}
    {section==='Squad'&&<><h3 className="font-bold">Dated squad reference</h3>
      {publishedSquad&&<details className="rounded border border-line p-3">
        <summary className="cursor-pointer text-sm">Published squad · {publishedSquad.date} · {publishedSquad.players.length} players</summary>
        <p className="my-2 text-xs">{source(publishedSquad.source,'Squad source')} · Separate from timeline selection</p>
        <ClubSquad published={publishedSquad}/>
      </details>}
      {db&&evidenceAvailable&&(!!roster?.length||squadKind)&&<button type="button" className="fm-btn"
        onClick={()=>{setSquad(undefined);setSquadError(false);setShowEvidence(!showEvidence)}}>
        {showEvidence?'Back to squad':'View player observations'}
      </button>}
      {activeRoster?.length||squad?<ClubSquad roster={activeRoster} squad={squad} start={start}/>:
      squadError?<p role="alert">Squad data could not be loaded. <button className="fm-btn" onClick={()=>setSquadError(false)}>Retry</button></p>:(squadKind||evidenceAvailable)&&db?<p role="status">Loading squad…</p>:<p className="text-xs text-muted">{!data?"Checking availability…":"No additional dated squad available. No players inferred."}</p>}</>}
    {section==='Fixtures'&&<Schedule id={club.id} record={record} today={timeline?.date} data={data?.data} open={setSelected}/>}
    {edition&&fixture&&<ProfileMatch fixture={fixture} edition={edition} state={record.state} busy={scope.busy}
      close={()=>select(undefined)} {...matchControls(edition,fixture,record.state,active?scope.act:undefined)}/>}
    {section==='History'&&<><h3 className="font-bold">Honours in this timeline</h3>{record.honours.length?<ul>{record.honours.map(e=><li key={e.competition+'/'+e.season+'/'+(e.period??'')}><CompetitionLink code={e.competition} season={e.season} label={record.title(e.competition)}/> · {e.season}{e.period?' · '+(e.period==='opening'?'Apertura':e.period==='closing'?'Clausura':e.period):''}</li>)}</ul>:<p className="text-xs text-muted">No completed titles recorded in this timeline.</p>}
      {profile?.history&&<section className="rounded bg-inset p-3 text-sm">
        <h3 className="font-bold">Historical league finishes</h3>
        <table className="fm-data my-2 w-full text-xs"><thead><tr><th>Season</th><th>League</th><th>Place</th></tr></thead>
          <tbody>{profile.history.seasons.map(r=><tr key={r.season}><td>{r.season}</td><td>{r.league}</td><td>{r.place}</td></tr>)}</tbody>
        </table>
        {source(profile.history.source,'Season records')}
      </section>}
      {profile?.honours&&<div className="rounded bg-inset p-3 text-sm">
        <h3 className="font-bold">Selected historical honours</h3>
        <ul>{profile.honours.titles.map(title=><li key={title}>{title}</li>)}</ul>
        {source(profile.honours.source,'Honours source')}
      </div>}
      {record.current[0]||record.leagues.at(-1)?<ClubRecord profileRows={record.rows} id={club.id} state={record.live} current={(record.current[0]??record.leagues.at(-1))!} packs={record.packs}/>:<EditionRecords rows={record.rows} renderName={r=>{const e=record.editions.find(e=>e.competition+'/'+e.season===r.key);return e?<CompetitionLink code={e.competition} season={e.season} label={r.name}/>:r.name}}/>}</>}
    {section==='Stadium'&&<><h3 className="font-bold">Sourced ground history</h3>{profile?.grounds?.length?profile.grounds.map((g,i)=>{const venue=data?.data?.venues[g.venue];return venue&&<div key={g.venue+i}><p className="mb-1 text-xs font-semibold capitalize">{g.kind} · {g.from??'Start unknown'} – {g.until??(g.kind==='former'?'End unknown':'end unrecorded')}</p><GroundInfo ground={venue}/></div>}):<p className="text-xs text-muted">No verified ground history.</p>}
      {references.length||profile?.groundObservation?<><h3 className="font-bold">Stadium reference observations</h3><p className="text-xs text-muted">Squad headers and season catalogues may reflect a later ground or capacity. These are references, not confirmed venues at the selected date.</p>{references.map((g,i)=><GroundInfo key={i} ground={g}/>)}{profile?.groundObservation&&<p className="text-xs">{profile.groundObservation} · {profile.identitySource&&source(profile.identitySource.url,'Archived club catalogue')}</p>}</>:<p className="text-xs text-muted">No additional ground observations.</p>}{profile?.locationObservations?.map((location,i)=><p key={i} className="text-xs">Listed club location: {location.location}{location.referenceEdition&&' · '+location.referenceEdition} · {source(location.source)}</p>)}{profile?.reportedGrounds?.length?<><h3 className="font-bold">Reported match venues / venue changes</h3><p className="text-xs text-muted">These reports do not establish home ground tenure or assign venues to simulation fixtures.</p>{profile.reportedGrounds.map((g,i)=><GroundInfo key={i} ground={g}/>)}</>:null}</>}
    {section==='UEFA'&&<><h3 className="font-bold">UEFA coefficient history</h3>{record.coefficients?<><p className="text-sm">Settled coefficient: <strong>{record.coefficients.scores[club.id]?.toFixed(3)??unknown}</strong> · Earned points: {record.coefficients.earned[club.id]?.toFixed(3)??unknown}</p><p className="text-xs text-muted">Association minimum may apply. Missing club-year data is unknown, not zero.</p><ColumnSorting rows={[...Array.from(record.coefficients.annual.entries()).sort((a,b)=>b[0]-a[0]).map(([year,s])=>({year,points:s.clubs[club.id],current:false})),...(!record.coefficients.annual.has(record.coefficients.currentYear)?[{year:record.coefficients.currentYear,points:record.coefficients.current?.clubs[club.id],current:true}]:[])]} keys={[r=>r.year,r=>r.points]}>{sort=><table className="fm-data w-full text-xs"><thead><tr>{sort.header('Season',0)}{sort.header('Recorded points',1)}</tr></thead><tbody>{sort.ordered.map(({row:r})=><tr key={r.year}><td>{r.year}/{String(r.year+1).slice(-2)}{r.current?' (current)':''}</td><td>{r.points?.toFixed(3)??'—'}</td></tr>)}</tbody></table>}</ColumnSorting></>:<p>Coefficient data unavailable before selecting a timeline.</p>}</>}
  </div>;
}
