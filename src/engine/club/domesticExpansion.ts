import {southRules,southEntries,southPack,names} from './southData'
import data from './domesticExpansion.json'
import rfef from './spanishFederation160.json'
import depthWestFranceSpain from './depthWestFranceSpain.json'
import depthWestFranceFeeders from './depthWestFranceFeeders.json'
import depthWestNetherlandsFeeders from './depthWestNetherlandsFeeders.json'
import depthWestPortugal from './depthWestPortugal.json'
import depthWestPortugalFeeders from './depthWestPortugalFeeders.json'
import depthWestSpainFeeders from './depthWestSpainFeeders.json'
import spainFeederDirectory from './spainFeederDirectory161.json'
import depthWestItalyFeeders from './depthWestItalyFeeders.json'
import italyFeederDirectory from './italyFeederDirectory161.json'
import depthWestAustria from './depthWestAustria.json'
import depthWestAustriaPools from './depthWestAustriaPools.json'
import depthWestBelgium from './depthWestBelgium.json'
import depthWestItalyAustria from './depthWestItalyAustria.json'
import depthWestBeneluxPortugal from './depthWestBeneluxPortugal.json'
import nz from './newZealand.json'
import russianB from './russianDivisionB.json'
import brazil from './brazilFeeder.json'
import serbiaThird from './serbiaThird.json'
import greeceThirdJan from './greeceThirdJan.json'
import brazilD from './americasBrazilD161.json'
import mexico from '../../../research/americas161/mex-col-ecu/mexico-fields.json'
import southernPools from './americasChlUryPerPools161.json'
import ecuadorPool from './americasMexColEcuPools161.json'
import argentinaPools from './americasArgentinaFeeder161.json'
import uefaPriors from './uefaOpeningPriors.json'
import type {LeagueRule,Start,Row} from './types'
import type {Pack, Catalogue} from '../../club/contract'

type Field={candidatesOnly?:boolean;autumn?:Partial<Row>[];fixtures?:{date:string;home:string;away:string}[];conferences?:Record<string,string[]>;divisions?:Record<string,string[]>;code:string;title:string;associationName:string;season:string;tier:number|null;rule?:LeagueRule;clubs:{id:string;name:string;association:string}[];sources:string[];note:string;results?:Pack['results'];openingTable?:Partial<Row>[];openingChampion?:string;priors?:Record<string,number>}
const baseline=data as unknown as Record<Start,Record<string,Field>>
const nzFields=nz.fields as unknown as Record<Start,Record<string,Field>>
const russianFields=russianB as unknown as Record<Start,Record<string,Field>>
const serbiaFields=serbiaThird as unknown as Record<Start,Record<string,Field>>
const greeceJanFields=greeceThirdJan as unknown as Record<Start,Record<string,Field>>
const fields=Object.fromEntries(Object.keys(baseline).map(start=>[start,{...baseline[start as Start],...nzFields[start as Start],...russianFields[start as Start],...serbiaFields[start as Start],...greeceJanFields[start as Start],
  ...(mexico as unknown as Record<Start,Record<string,Field>>)[start as Start],...(southernPools as unknown as Record<Start,Record<string,Field>>)[start as Start],...(ecuadorPool as unknown as Record<Start,Record<string,Field>>)[start as Start],...(argentinaPools.fields as unknown as Record<string,Field>),[brazil.code]:{...brazil,rule:{...brazil.rule,feederOnly:false}} as Field,[brazilD.code]:brazilD as Field,
  ...depthWestFranceSpain[start as Start],...depthWestFranceFeeders[start as Start],...depthWestNetherlandsFeeders[start as Start],...depthWestPortugal[start as Start],...depthWestPortugalFeeders[start as Start],...depthWestSpainFeeders[start as Start],...depthWestItalyFeeders[start as Start],...depthWestAustria[start as Start],...depthWestAustriaPools[start as Start],...depthWestBelgium[start as Start],...depthWestItalyAustria[start as Start],...depthWestBeneluxPortugal[start as Start]}])) as unknown as Record<Start,Record<string,Field>>
// Egypt is shrinking from 21 to 20 to 19. A missing opening table or
// unselected lower division cannot manufacture relegations. Use the actual
// rollover fields at runtime, and a projected size for standalone rule views.
export function egyptFields(rules:Record<string,LeagueRule>,top:number,lower:number){
  if(rules['EGY.1']&&top){
    const r=rules['EGY.1']
    r.size=top
    if(top===21||top===20){r.legs=1;r.split={sizes:[top-14,14],legs:1,carry:'full'};r.splitOn='02-20'}
    else {r.legs=2;delete r.split;delete r.splitOn}
  }
  if(rules['EGY.2']&&(top||lower)){
    const r=rules['EGY.2']
    if(lower)r.size=lower
    // Subsequent dates/formats are projections. Do not keep shrinking a
    // closed pyramid forever when the third-tier pathway is unverified.
    if(r.promotion&&top)r.promotion.expansion=top>19?-1:0
  }
}
// Apply the 14-team K1 reform only after the linked 12-team edition settles.
export function koreaFields(rules:Record<string,LeagueRule>,top:number,lower:number){
  if(rules['KOR.1']&&top){
    const r=rules['KOR.1'];r.size=top
    if(top===12){r.split={sizes:[6,6],legs:1,carry:'full'};r.splitOn='10-24'}
    else {delete r.split;delete r.splitOn}
  }
  if(rules['KOR.2']&&(top||lower)){
    const r=rules['KOR.2'];if(lower)r.size=lower
    if(top)r.promotion=top===14?{to:'KOR.1',automatic:1,challenge:true,playoff:4,semiLegs:1,homeFinal:true,higherSeed:'aggregate',rankDraw90:true}:{to:'KOR.1',automatic:2,playoff:4,koreanExpansion:true,expansion:2}
  }
}
export function expansionRules(start:Start,year?:number):Record<string,LeagueRule>{
  const rules=Object.fromEntries(Object.entries(fields[start]).filter(([,f])=>f.rule).map(([code,f])=>[code,structuredClone(f.rule!)]))
  if(year!==undefined&&rules['EGY.1']&&rules['EGY.2']){
    const shrink=Math.min(rules['EGY.1'].size!-19,Math.max(0,year-2026))
    egyptFields(rules,rules['EGY.1'].size!-shrink,rules['EGY.2'].size!+shrink)
  }
  if(year!==undefined&&year>(start==='2026-01-01'?2026:2027)&&rules['KOR.1'])koreaFields(rules,14,15)
  if(year!==undefined&&year>=2026)for(const code of ['KSA.3.1','KSA.3.2'])if(rules[code]?.promotion)rules[code].promotion!.automatic=0
  if(year!==undefined&&year>=2026&&rules['VIE.2']?.promotion)rules['VIE.2'].promotion={to:'VIE.1',automatic:2}
  if(year!==undefined&&year>=2027&&rules['USA.1'])rules['USA.1']={...rules['USA.1'],calendar:'winter',opens:'07-17',closes:'04-30'}
  if(year!==undefined&&year>=2026)for(const code of ['TUR.3.red','TUR.3.white'])if(rules[code])rules[code].size=18
  if(year!==undefined&&year>=2027&&rules['CRO.3']?.promotion)rules['CRO.3'].promotion.challenge=true
  if(year!==undefined){
    for(const zone of ['beograd','istok','vojvodina','zapad']){
      const code='SRB.3.srpska-liga-'+zone
      if(rules[code]){
        const shrink=(year===2026&&(zone==='beograd'||zone==='vojvodina'))||(year===2027&&(zone==='beograd'||zone==='zapad'))
        rules[code].promotion={to:'SRB.2',automatic:1,...(shrink?{expansion:-1}:{})}
        if(year===2027&&(zone==='beograd'||zone==='vojvodina'))rules[code].size=zone==='beograd'?15:17
        else if(year>=2028&&(zone==='beograd'||zone==='vojvodina'||zone==='zapad'))rules[code].size=zone==='beograd'?16:17
      }
    }
  }
  if(year!==undefined&&year>=2028&&rules['BRA.4']?.promotion)rules['BRA.4'].promotion.expansion=0
  if(year!==undefined&&year>=2027&&rules['NZL.1'])Object.assign(rules['NZL.1'],{size:12,legs:2,opens:'03-27',closes:'09-25'})
  return Object.assign(rules,structuredClone(southRules))
}
// Former full Austrian state divisions remain readable for existing snapshots only.
export const legacyAustriaState=(code:string)=>/^AUT\.4\.[^.]+$/.test(code)
export function expansionEntries(start:Start):Catalogue['competitions']{
  return [...southEntries(start),...Object.values(fields[start]).filter(f=>!legacyAustriaState(f.code)).map<Catalogue['competitions'][number]>(f=>({competition:f.code,title:f.title,season:f.season,tier:f.tier,
    status:f.results?.length?'provisional_results':'retrospective_membership_only',teams:f.clubs.length,results:f.results?.length??0,elo:0,ties:0,members:f.clubs.map(({id,name})=>({id,name}))}))]
}
export function expansionAssociations(start:Start){
  // July has standalone cups for associations without a July league.
  // Share the catalogue labels only. Membership and results stay dated.
  const labels={MAR:fields['2026-01-01']['MAR.1'].associationName,TAN:fields['2026-01-01']['TAN.1'].associationName}
  return Object.assign({},names,labels,Object.fromEntries(Object.values(fields[start]).map(f=>[f.code.split('.')[0],f.associationName])))
}
export function expansionPack(start:Start,code:string):Pack|undefined{
  const f=fields[start][code]
  if(!f)return southPack(start,code)
  const priors:Record<string,number>=f.priors??(start==='2026-07-01'?(uefaPriors as Record<string,Record<string,number>>)[code]??{}:{})
  return {competition:code,title:f.title,season:f.season,tier:f.tier,start,status:f.results?.length?'provisional_results':'retrospective_membership_only',
    releaseReady:false,source:f.candidatesOnly?'regional candidates':start==='2026-01-01'&&code.startsWith('RUS.')?'sporting projection':'reviewed research membership',
    rules:{sources:f.sources,note:f.note,...(f.candidatesOnly?{candidatesOnly:true}:{})},
    clubs:Object.fromEntries(f.clubs.map(c=>[c.id,{...c,elo:null,...(priors[c.id]!==undefined?{estimate:priors[c.id],expansionPrior:'peer-v1' as const}:{})}])),estimates:{...priors},results:structuredClone(f.results??[]),details:[]}
}
export function isFeederOnly(code:string){return Object.values(fields).some(anchor=>anchor[code]?.rule?.feederOnly)}
export function isExpansionLeague(code:string,start:Start){return !!southRules[code]||Object.hasOwn(fields[start],code)}
export function expansionNote(code:string,start:Start){return fields[start][code]?.note}

// Only stable non-legacy IDs actually present in reviewed fields are admitted.
const reviewedIds=new Set(Object.values(fields).flatMap(anchor=>Object.values(anchor).flatMap(f=>f.clubs.map(c=>c.id))))
// The national Copa Federación ledger also contains exact regional IDs.
// Only those reviewed keys are valid. No blanket prefix or league activation.
const spanishDirectoryIds=new Set(Object.values(spainFeederDirectory).flatMap(anchor=>Object.values(anchor).flatMap(group=>group.map(c=>c.id))))
const italianDirectoryIds=new Set(Object.values(italyFeederDirectory).flatMap(anchor=>Object.values(anchor).flatMap(group=>group.map(c=>c.id))))
export function isExpansionClubId(id:string){return reviewedIds.has(id)||spanishDirectoryIds.has(id)||italianDirectoryIds.has(id)||Object.hasOwn(rfef.clubs,id)}

export function mexicoOpening(start:Start){
  const f=fields[start]['MEX.1']
  return f?.openingTable&&f.openingChampion?{table:f.openingTable,champion:f.openingChampion}:undefined
}

export function mlsGroups(start:Start,winter:boolean){
  const f=fields[start]['USA.1'];return winter?f.divisions!:f.conferences!
}

export function mlsOpeningFixtures(start:Start){return fields[start]['USA.1'].fixtures??[]}

export function northAmericanGroups(start:Start,code:string){return fields[start][code].conferences!}

// The previous phase is a completed ranking, never a set of simulated scores.
// Its outgoing clubs may not be present in the new pack.
export function russianOpeningOrder(code:string){
  return russianFields['2026-01-01'][code]?.autumn?.map(row=>row.club!)??[]
}
