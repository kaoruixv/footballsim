import {editionKey,warning,type Calendar} from './calendar'
import {shuffle} from './match'
import {seniorEntrant} from './reserveRules'
import type {RegistryField} from './registryRules'
import type {Edition} from './types'

type Editions=Map<string,Edition>

// CBF groups 111–118, in official order. Hosts reverse for references 135–142.
const last16=[
  ['4f6c0bd9b963c90d48ef','501599b15ed4cdfaea6b','08-01','08-05'], // Vasco da Gama v Fluminense
  ['41f22779823ae8a00ccd','93f7c0c774b097c65c4b','08-02','08-06'], // Internacional v Corinthians
  ['9d6562aa120f4e489dac','6b0c551da59ff3433378','08-02','08-05'], // Mirassol v Grêmio
  ['005fdd99270eb9334daf','4c6de2b1fb967609a31d','08-03','08-06'], // Athletico Paranaense v Vitória
  ['c5cb925bcf621668c74f','9381102dd52447bfcb24','08-01','08-04'], // Atlético Mineiro v Juventude
  ['555d7bac5435a34066ee','cc6e2df5581845414f3d','08-01','08-04'], // Santos FC v Remo (PA)
  ['2799bb1f2cf2af3ab7cc','9f87e032359055e1cda7','08-02','08-05'], // Chapecoense (SC) v Cruzeiro
  ['0ffb0702749700e8c737','124075343cec978ae409','08-02','08-05'], // Palmeiras v Fortaleza
]
export const brazilOpening={
  start:'2026-07-01',season:'2026',knownBy:'2026-06-22',
  sources:['https://www.cbf.com.br/futebol-brasileiro/noticias/copa-brasil-masculino/a/sorteio-da-copa-do-brasil-define-confrontos-da-6-fase','https://stcbfsiteprdimgbrs.blob.core.windows.net/img-site/cdn/Tabela_Detalhada_6_Fase_Copa_Betano_do_Brasil_2026_1_ecf9a829ca.pdf'],
  matches:last16.flatMap(([home,away,first,second])=>[
    {home,away,date:'2026-'+first,stage:'R16'},
    {home:away,away:home,date:'2026-'+second,stage:'R16'}
  ])
}

function publishedRound(cal:Calendar,e:Edition) {
  const winners:string[]=[]
  for(let i=0;i<last16.length;i++){
    const [opening,reverse]=brazilOpening.matches.slice(2*i,2*i+2)
    const details={tie:'R16.'+(i+1),publishedPairing:true as const,publishedDate:true as const}
    const first=cal.game(e,{...opening,...details,leg:1,deciding:false},undefined,true)
    const last=cal.game(e,{...reverse,...details,leg:2,firstLeg:first.id,deciding:true,directKicks:true},first,true)
    if(last.winner)winners.push(last.winner)
  }
  if(winners.length===8)return winners
}

export function brazilCup(cal:Calendar,e:Edition,year:number,current:Editions,_prior:Editions,declared?:RegistryField):Edition {
  const opening=year===2026&&cal.input.start===brazilOpening.start
  const qualifiers=opening?last16.flatMap(([home,away])=>[home,away]):
    year>2026&&declared?.groups.length===1?declared.groups[0]:[]
  const eligible=new Set(['BRA.1','BRA.2'].flatMap(code=>Object.keys(current.get(code)?.clubs??{})))
  if(qualifiers.length!==16||new Set(qualifiers).size!==16||
    qualifiers.some(id=>!eligible.has(id)||cal.clubs[id]?.association!=='BRA'||cal.clubs[id].placeholder||!seniorEntrant(cal.clubs[id],cal.input.options))){
    e.deferred=true
    warning(e,'Copa do Brasil requires 16 distinct verified last-16 qualifiers for this edition. State entries and results are unavailable.')
    return e
  }
  for(const id of qualifiers)cal.add(e,id)
  warning(e,opening?'Published 2026 last-16 pairings and dates. Earlier rounds omitted. Later draws, dates and neutral final venue projected.':
    'Provisional continuation from the supplied last-16 field. Draws and dates use the projected 2026 format.')
  const draw=(ids:string[],stage:string)=>shuffle(ids.slice().sort(),cal.input.seed,editionKey(e)+'/'+stage)
  const pairs=(ids:string[])=>Array.from({length:ids.length/2},(_,i)=>({home:ids[2*i],away:ids[2*i+1]}))
  const date=(day:string)=>year+'-'+day
  const eight=opening?publishedRound(cal,e):
    cal.round(e,'R16',pairs(draw(qualifiers,'R16')),date('08-01'),2,false,true,date('08-06'))
  if(!eight)return e
  // The QF draw fixes the entire bracket. Only the order of the SF legs is drawn again.
  const four=cal.round(e,'QF',pairs(draw(eight,'QF')),date('08-26'),2,false,true,date('09-02'))
  if(!four)return e
  const semis=pairs(four).map(({home,away},i)=>{
    const [first,second]=draw([home,away],'SF/hosts/'+i)
    return {home:first,away:second}
  })
  const finalists=cal.round(e,'SF',semis,date('11-01'),2,false,true,date('11-08'))
  if(!finalists)return e
  const final=cal.round(e,'final',pairs(finalists),date('12-06'),1,true,true)
  if(final){e.champion=final[0];e.complete=true}
  return e
}
