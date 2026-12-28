import {Calendar,editionKey,season,warning} from './calendar'
import {shuffle} from './match'
import type {Club,Edition,Pack,Pairing} from './types'

// KFA May 21 draw and June 21 preliminary report, 2026; same stable
// I1 identities, no extra playable K5 tier. The I2 July prior-only estimate
// for these eight tier-five clubs is 992, not observed ClubElo.
const amateurs:Record<string,string>={
 '5992783fc2ca3b38e724':'양산 유나이티드','269e915300b0e95c9f99':'안성 시민',
 'cb9c4d4219fa648bc457':'청주 쇼킹','4f9c1cf6a4edbd2ec657':'양천 TNT',
 '11c3f98057ef96bcfc39':'인천서구 서곶','14c9a76051534dd4c255':'여수 아름',
 '637134ba11c894fd3f58':'연수 송도','1370c3e7766f18c55a59':'울산남구 ULSAN'
}
export const koreanCupAmateurs=():Record<string,Club>=>Object.fromEntries(Object.entries(amateurs).map(([id,name])=>[id,{id,name,association:'KOR',elo:null,estimate:992}]))
const prelim:[string,string,number,number][]=[
 ['5992783fc2ca3b38e724','269e915300b0e95c9f99',1,2],
 ['cb9c4d4219fa648bc457','4f9c1cf6a4edbd2ec657',3,9],
 ['11c3f98057ef96bcfc39','14c9a76051534dd4c255',2,1],
 ['637134ba11c894fd3f58','1370c3e7766f18c55a59',0,4]
]
const early:string[][]=[
 ['77b91358945ebfc1e9e7','462fe1b2128ef723bee4'],['08738e48c68e0cd6533e','585121748a29fa9fdd5c'],
 ['eadbffd025d39ea1a7ae','e448e62c86ee5bb85127'],['f1f36c37c1ef26f6909d','ab35a41d09391373c2f0'],
 ['a4e09c5306b1c1eb63c9','269e915300b0e95c9f99'],['55594404319da05c0d6d','f61995e90a16d2f54eb4'],
 ['1370c3e7766f18c55a59','626ce86f40e30110afc2'],['f9886d194b23eb019515','e06825b918cf3d46f6c8'],
 ['4f9c1cf6a4edbd2ec657','f87a5b616576bd6e905f'],['6de69a97bc3b437e55aa','cee08c20162a20fc1999'],
 ['c17a9d822466cd618da0','4a181f528d7013de3d3b'],['a0eec7ea8c1916de628f','11c3f98057ef96bcfc39'],
 ['a2c938301b7ef33c3b53','04c6aaff51856bf4d039'],['1119a2899a251d0dac66','1e42a4b0c5f401b89832'],
 ['0a09b5f502bd383bd039','73b26e4a9f25ab3b4856']
]
// Numbered slots refer to the winner of the previous scheduled match,
// never the real-world winner of a match after the anchor.
type Slot=string|number
const second:Slot[][]=[
 ['497bd5c8875bf3ab91f4','4822172ef2421c1409fe'],['08d87c94a75102270eec',0],[3,'ebd96a5ff7eb77c50c13'],
 ['572540da49f5c932aa42',4],[12,'52dc3e5a725a013aae7a'],['e40defcd4abc445cdec2',5],
 ['b1f67bcb92ff81b5a4c1',13],['75e5a4ea8c0fffb160d8',6],['8e50fe2bdb4280c2a794',14],
 ['311abdcfee01b9460837',7],[10,'e34f0e86c481e8d95fcc'],['a2e824527c584ae4cb89',8],
 [1,'0c737ff2a81d40fefe06'],['deb00ba75d8e1767115b',2],['8dc518d17a6779374029',11],['e489567bd8665e04d275',9]
]
const third:Slot[][]=[
 [0,1],[2,'e1b5f1554f30cd328a0f'],['13f2e2f8225854257052',3],[4,5],[8,9],
 [10,'7c4824d531b73fae3211'],['a2a85e52b67c678a5d84',11],[14,'80cff37b2ed71a1c3551'],
 ['7cb8d85cf24c7abdae98',15],[6,'ec83dfa28c43a428cd84'],['822b96c2f417f1b5af49',7],[12,13]
]
const last16:Slot[][]=[
 [0,'613e17aed81860a7280b'],[1,2],['95a5b314ed6a04657398',3],[9,10],
 [4,'0844fb41016948e07b83'],[5,6],[7,8],['6a88949ef88765d0f35b',11]
]
export function koreaCup(cal:Calendar,p:Pack,year:number,leagues:Map<string,Edition>,continental:ReadonlySet<string>){
 const opening=year===2026&&cal.input.start==='2026-07-01'
 const tier=(n:number)=>{const e=leagues.get('KOR.'+n);return (e?.table?.map(r=>r.club)??Object.keys(e?.clubs??{})).filter(id=>!cal.input.options.reserveParents?.[id]&&id!=='ab60d57adfbc3efcff59')}
 const [top,secondTier,thirdTier,fourth]=[1,2,3,4].map(tier)
 const low=Object.keys(amateurs)
 const field=[...top,...secondTier,...thirdTier,...fourth,...low]
 const e=cal.open(p.competition,p.title,season(year),[...new Set(field)].filter(id=>!!cal.clubs[id]))
 if(new Set(field).size!==63||field.length!==63||field.some(id=>!cal.clubs[id])||
    thirdTier.length+fourth.length!==26||top.length<12||secondTier.length<15){
   e.deferred=true;warning(e,'Complete eligible cup field unavailable; no missing club identities inferred.');return e
 }
 warning(e,opening?'KFA May 2026 published bracket through round of 16; four verified June preliminary results. Later draw and venue dates projected.':
   'Projected KFA staggered entry format; eight verified 2026 K5 identities reused as provisional cup-only candidate pool, future regional nominations and AFC byes subject to licensing.')
 function round(stage:string,entries:Pairing[],date:string,fixed=false,neutral=false){
   if(!fixed)return cal.round(e,stage,entries,date,1,neutral)
   const winners=entries.map((g,i)=>cal.game(e,{...g,stage,date,tie:stage+'.'+(i+1),leg:1,deciding:true,publishedPairing:true}).winner)
   return winners.every(Boolean)?winners as string[]:undefined
 }
 const pairs=(ids:string[],stage:string)=>{const a=shuffle(ids,cal.input.seed,editionKey(e)+'/'+stage);return a.filter((_,i)=>i%2===0).map((home,i)=>({home,away:a[2*i+1]}))}
 const slots=(rows:Slot[][],winners:string[]=[])=>rows.map(([h,a])=>({home:typeof h==='number'?winners[h]:h,away:typeof a==='number'?winners[a]:a}))
 let q:string[]|undefined
 if(opening){
   q=prelim.map(([home,away,hg,ag],i)=>{
     const winner=hg>ag?home:away
     cal.game(e,{home,away,stage:'preliminary',date:year+'-06-20',tie:'preliminary.'+(i+1),leg:1,deciding:true,source:'historical',score:{hg,ag},winner,publishedPairing:true,publishedDate:true},undefined,true)
     return winner
   })
 }else q=round('preliminary',pairs(low,'preliminary'),year+'-07-02')
 // Future K1 14 / K2 15 expansion: fill round two to 32 by earlier
 // entry of two K1 clubs, retaining four latest-entry seeds and eight R3 seeds.
 if(!q)return e
 let w=round('R1',opening?slots(early):pairs([...q,...thirdTier,...fourth],'R1'),year+'-07-04',opening);if(!w)return e
 const seeded=shuffle(top,cal.input.seed,editionKey(e)+'/seeds').sort((a,b)=>Number(continental.has(b))-Number(continental.has(a)))
 const late=seeded.slice(0,4),mid=seeded.slice(4,12),earlyTop=seeded.slice(12)
 w=round('R2',opening?slots(second,w):pairs([...w,...secondTier,...earlyTop],'R2'),year+'-07-15',opening);if(!w)return e
 w=round('R3',opening?slots(third,w):pairs([...w,...mid],'R3'),year+'-07-29',opening);if(!w)return e
 w=round('R16',opening?slots(last16,w):pairs([...w,...late],'R16'),year+'-08-19',opening);if(!w)return e
 for(const [stage,date] of [['QF','05-19'],['SF','05-26'],['final','06-05']]){
   w=round(stage,pairs(w,stage),(year+1)+'-'+date,false,stage==='final');if(!w)return e
 }
 e.champion=w[0];e.complete=true;return e
}
