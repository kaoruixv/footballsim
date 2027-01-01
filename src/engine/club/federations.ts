import type {LeagueRule, Options, Promotion, Start} from './types'

export const regionalliga = ['nord','west','sudwest','nordost','bayern'].map(zone=>'GER.4.'+zone)
export const regionalPolicy=(policy:Options['domesticPolicy'])=>policy==='selective-v8'||policy==='selective-v9'
export const membershipPolicy=(policy:Options['domesticPolicy'])=>policy==='selective-v7'||regionalPolicy(policy)
export const feederPolicy=(policy:Options['domesticPolicy'])=>policy==='selective-v6'||membershipPolicy(policy)
export const auditedPolicy=(policy:Options['domesticPolicy'])=>policy==='selective-v5'||feederPolicy(policy)
export const playoffPolicy=(policy:Options['domesticPolicy'])=>policy==='selective-v4'||auditedPolicy(policy)
export const revisedFederations=(policy:Options['domesticPolicy'])=>policy==='selective-v3'||playoffPolicy(policy)
export const federationPolicy=(policy:Options['domesticPolicy'])=>policy==='selective-v2'||revisedFederations(policy)

// Dated pack overlays. Keep the catalogue used by prior engines immutable.
// See R3-FEDERATIONS.md for the sporting rules and licensing boundaries.
export function federationRules(rules:Record<string,LeagueRule>,start:Start,year:number,current=false,playoffs=false,audited=false) {
  const january=start==='2026-01-01'
  function add(code:string,size:number,format:Partial<LeagueRule>={}){
    const host=code.split('.')[0]
    rules[code]={calendar:rules[host+'.1'].calendar,size,provisional:true,order:rules[host+'.1'].order,...format}
  }
  function link(code:string,to:string,automatic=1,other:Partial<Promotion>={}){
    if(rules[code]&&rules[to]) rules[code]={...rules[code],promotion:{to,automatic,...other}}
  }
  if(year>=2026){
    // FSHF transition. Only January has the lower pyramid to supply
    // two additional top-flight places without leaving vacancies.
    const expanded=january&&year>=2027
    add('ALB.1',expanded?12:10,{legs:expanded?2:3,
      split:{sizes:expanded?[6,6]:[6,4],legs:expanded?2:[2,3],carry:'half'}})
    if(year>=2027)Object.assign(rules['ALB.2'],{legs:2,split:{sizes:[6,6],legs:2,carry:'half'}})
    link('ALB.2','ALB.1',2,{playoff:4,semiLegs:1,challenge:true,challengeLegs:1,
      ...(january&&year===2026?{expansion:2}:{})})
  }
  if(!january){
    // FAF confirms the two promotion paths. Reuse the last published
    // group cycle provisionally for the seven-club field.
    add('AND.2',7,{legs:3,opens:'09-12'})
    link('AND.2','AND.1',1,{challenge:true})
  }
  add('EST.5.nw',13,{closes:'10-25'})
  for(const [zone,n] of [['ne',10],['sw',9]] as const)
    add('KAZ.3.'+zone,n,{legs:3,interzone:zone==='ne'?'KAZ.3.sw':'KAZ.3.ne'})
  if(current){
    const order:LeagueRule['order']=['gd','won','gf','headPoints','headWins','headGd','headGoals','discipline']
    Object.assign(rules['KAZ.2'],{order,championship:'tie'})
    for(const zone of ['ne','sw']){
      rules['KAZ.3.'+zone].order=order
      link('KAZ.3.'+zone,'KAZ.2',0,{combined:'champions'})
    }
    if(year>=2026){
      const ranking:LeagueRule['order']=['headPoints','headGd','gf','awayGoals','won','awayWins']
      rules['KOS.1'].order=ranking
      add('KOS.2',year===2026?18:16,{legs:2,order:ranking})
      link('KOS.2','KOS.1',2,{challenge:true,challengeLegs:1})
      if(january){
        add('KOS.3',year<2028?18:16,{legs:2,order:ranking})
        link('KOS.3','KOS.2',2,year===2026?{expansion:-2}:{})
      }
    }
    // KAP art. 27 establishes the champion's right. Additional
    // promotion places need the competition-specific proclamation.
    if(!january)link('GRE.2','GRE.1',0,{combined:'champions'})
  }
  if(playoffs){
    rules['CZE.1'].split={...rules['CZE.1'].split!,chanceLiga:true}
    if(!january)Object.assign(rules['GRE.2'],{championship:'greekTie',
      order:['headPoints','headGd','gd','gf','won','awayGoals','awayWins']})
    rules['SMR.1'].championship='placement'
    rules['MDA.1'].split={...rules['MDA.1'].split!,carry:['meetings-floor','full']}
    if(year>=2026){
      add('MKD.1',10,{legs:4})
      add('MKD.2',14)
      link('MKD.2','MKD.1',2,{challenge:true,challengeLegs:1,challengeKicks:true})
      const serbian:Partial<LeagueRule>={
        order:['headPoints','headGd','headGoals','gd','gf','discipline'],
        twoClubOrder:['headPoints','headGd','gd','gf','discipline',null]
      }
      const size=year===2026?14:12
      const lower=year<2028?16:14
      add('SRB.1',size,{...serbian,split:{sizes:year===2026?[6,8]:[12],legs:1,carry:'full',regularRank:year===2026}})
      add('SRB.2',lower,{...serbian,split:{sizes:[6,lower-6],legs:1,carry:'full',regularRank:true}})
      if(year===2026)link('SRB.2','SRB.1',2,{expansion:-2})
      else link('SRB.2','SRB.1',1,{challenge:true})
      for(const zone of ['beograd','istok','vojvodina','zapad']){
        const shrink=(year===2026&&(zone==='beograd'||zone==='vojvodina'))||(year===2027&&(zone==='beograd'||zone==='zapad'))
        link('SRB.3.srpska-liga-'+zone,'SRB.2',1,shrink?{expansion:-1}:{})
      }
    }else{
      link('MKD.2','MKD.1',1,{challenges:2,expansion:-2,challengeLegs:1,challengeKicks:true})
      rules['SRB.2'].split={sizes:[6,10],legs:1,carry:'full'}
      link('SRB.2','SRB.1',2,{expansion:-2})
      for(const zone of ['beograd','istok','vojvodina','zapad']){
        const shrink=zone==='beograd'||zone==='istok'
        link('SRB.3.srpska-liga-'+zone,'SRB.2',1,shrink?{expansion:-1}:{})
      }
    }
    if(year>=2026){
      add('BUL.1',14,{split:{sizes:[4,4,6],legs:[2,2,1],carry:'full'}})
      rules['BUL.2'].size=year===2026?18:16
      link('BUL.2','BUL.1',1,{challenges:2,challengeLegs:1,incumbentFirst:true})
      for(const zone of ['ne','nw','se','sw']){
        const south=zone.startsWith('s')
        link('BUL.3.'+zone,'BUL.2',south?1:0,{combined:'bulgaria',challengeLegs:1,
          ...(south&&year===2026?{expansion:-1}:{})})
      }
    }else link('BUL.2','BUL.1',1,{expansion:-2,challenge:true,challengeLegs:1,incumbentFirst:true})
  }
  if(audited){
    if(year===2027){
      for(const code of regionalliga){
        const contested=code==='GER.4.nord'||code==='GER.4.nordost'
        link(code,'GER.3',contested?0:1,contested?{combined:'regionalTie'}:{})
      }
    }
    if(year>=2028){
      for(const code of regionalliga.slice(0,4)){
        rules[code].size=20
        link(code,'GER.3')
      }
      delete rules['GER.4.bayern']
    }
    // Joint runner-up ties precede the survival tie in the upper division.
    for(const n of [1,2])link('NOR.3.'+n,'NOR.2',1,{combined:'runners',challengeLegs:2,incumbentFirst:year===2026})
    for(const zone of ['north','south']){
      const code='WAL.2.cymru-'+zone
      if(year===2025)link(code,'WAL.1',3,{expansion:2})
      else link(code,'WAL.1',1,{combined:'runners',challengeLegs:1})
    }
    rules['NIR.1'].order=['gd','gf','headPoints','headGd']
    if(january&&year===2025){
      link('CRO.3','CRO.2',5,{expansion:4})
      link('NIR.3','NIR.2',4,{expansion:4})
    }
    if(year>=2026&&january){
      // Preserve the number of known clubs where no fourth level exists.
      add('WAL.1',16,{split:{sizes:[6,4,6],legs:1,carry:'full'}})
      for(const z of ['north','south'])rules['WAL.2.cymru-'+z].size=14
      add('NIR.2',16,{split:{sizes:[8,8],legs:1,carry:'full'}})
      link('NIR.2','NIR.1',1,{challenge:true})
      rules['NIR.3'].size=10
      rules['CRO.2'].size=16
      rules['CRO.2'].legs=2
      rules['CRO.3'].size=12
    }
    // HNS Glasnik 48/2025 supersedes the August start date.
    if(year>=2027){
      link('CRO.2','CRO.1',1,{challenge:true})
      link('CRO.3','CRO.2',1,{challenge:true})
    }
  }
  for(const g of ['a','b']){
    if(january){
      add('ALB.4.'+g,year<=2026?9:g==='a'?7:8)
      if(year>=2027&&g==='a')rules['ALB.3.a'].size=12
      link('ALB.3.'+g,'ALB.2',year===2026?2:1,{playoff:4,semiLegs:1,challenge:true,challengeLegs:1,
        ...(year===2026?{expansion:1}:{})})
      add('GRE.2.'+g,10,{split:{sizes:[4,6],legs:2,carry:'half'}})
      link('GRE.2.'+g,'GRE.1')
    }
    add('MDA.2.'+g,!january&&g==='b'?5:6,{legs:3,closes:'02-10'})
    link('MDA.2.'+g,'MDA.1',0,{combined:'moldova'})
    link('CZE.3.'+g,'CZE.2',0,{combined:'regionalTie'})
    link('NED.4.'+g,'NED.3',1,{combined:'dutch'})
    link('POR.3.'+g,'POR.2',0,{combined:'portugal'})
    link('LVA.3.'+g,'LVA.2',0,{combined:'latvia'})
    if(rules['POR.3.'+g])rules['POR.3.'+g].closes='01-31'
  }
  if(audited){
    link('LTU.3','LTU.2',2,{challenge:true})
    if(january&&year>=2026)rules['BIH.2.fbih'].size=16
  }else link('LTU.3','LTU.2',3)
  for(const zone of ['nw','se'])link('EST.5.'+zone,'EST.4',1,{combined:'estonia'})
  link('EST.4','EST.3',2,{challenge:true})
  link('CYP.2','CYP.1',3)
  link('CYP.3','CYP.2',3)
  link('CZE.3.msfl','CZE.2')
  link('FRO.3','FRO.2',1,{challengeLegs:1})
  for(const code of Object.keys(rules)){
    if(code.startsWith('SVN.3.'))link(code,'SVN.2')
    if(code.startsWith('AUT.3.'))link(code,'AUT.2')
    if(code.startsWith('FRA.4.'))link(code,'FRA.3')
    if(code.startsWith('SVK.3.'))link(code,'SVK.2')
    if(code.startsWith('BIH.3.rs-'))link(code,'BIH.2.rs')
    if(code.startsWith('BIH.3.fbih-'))link(code,'BIH.2.fbih')
    if(code.startsWith('HUN.3.'))link(code,'HUN.2',0,{combined:'hungary'})
    if(code.startsWith('SUI.4.'))link(code,'SUI.3',0,{combined:'swiss'})
    if(code.startsWith('POL.4.'))link(code,'POL.3',1,{combined:'poland'})
    if((january||current)&&code.startsWith('SCO.5.'))link(code,'SCO.4',0,{combined:'scotland'})
  }

}

// Multiple destinations need the complete set of groups on both sides.
export function sharedRoute(code:string){
  if(code.startsWith('ESP.4.'))return 'ESP.3'
  if(code.startsWith('ITA.4.'))return 'ITA.3'
  if(code.startsWith('POR.4.'))return 'POR.3'
  if(code.startsWith('BEL.3.'))return 'BEL.2'
  if(['AUT.3.nord','AUT.3.sud'].includes(code))return 'AUT.2'
  if(code.startsWith('ALB.4.'))return 'ALB.3'
  if(code.startsWith('MDA.3.'))return 'MDA.2'
}
