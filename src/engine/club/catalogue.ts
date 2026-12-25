import type { Criterion, LeagueRule, Promotion, Start } from './types'

// C0.2 identifiers, with opening field sizes by start. Zero means the pack
// does not exist at that start. Later seasons keep the simulated membership.
type Size = number | [number, number]
type Format = Omit<LeagueRule, 'calendar' | 'size'>
type Definition = { size: Size; format: Format }
const definitions: Record<string, Definition> = {}
const summer = new Set('BLR EST FIN FRO GEO IRL ISL KAZ LTU LVA NOR SWE'.split(' '))
const head: Criterion[] = ['headPoints', 'headGd', 'gd', 'gf']
const orders: Record<string, Criterion[]> = {
  GER: ['gd', 'gf', 'headPoints', 'headGd', 'headAwayGoals', 'awayGoals'],
  FRA: ['gd', 'headPoints', 'headGd', 'headGoals', 'headAwayGoals', 'gf', 'awayGoals', 'discipline'],
  ESP: head, ITA: head, TUR: head, POL: head, CRO: head, GRE: head, UKR: head,
  POR: ['headPoints', 'headGd', 'headAwayGoals', 'gd', 'won', 'gf'],
  BEL: ['won', 'gd', 'gf', 'awayWins', 'awayGoals'], HUN: ['won', 'gd', 'gf', 'headPoints', 'headGd'],
  RUS: ['headPoints', 'headGd', 'headGoals', 'won', 'gd', 'gf'],
  SCO: ['gd', 'gf', 'headPoints', 'headGd'], SUI: ['gd', 'gf', 'headPoints', 'headGd'],
  NED: ['gd', 'gf', 'headPoints', 'headGd'], NOR: ['gd', 'gf', 'headPoints', 'headGd']
}
function add(code: string, size: Size, format: Format = {}) {
  definitions[code] = { size, format }
}
function split(sizes: number[], legs: number | number[], carry: NonNullable<LeagueRule['split']>['carry'] = 'full', regular = 2): Format {
  return { legs: regular, split: { sizes, legs, carry } }
}
function league(host: string, size: Size, format: Format = {}) { add(host + '.1', size, format) }
function lower(code: string, size: Size, automatic: number, route: Partial<Promotion> = {}, format: Format = {}) {
  const [host, tier] = code.split('.')
  add(code, size, { ...format, promotion: { to: host + '.' + (Number(tier) - 1), automatic, ...route } })
}
const challenge = { challenge: true }
const twoChallenges = { challenges: 2 }
const four = { playoff: 4, semiLegs: 1, homeFinal: true } as const
const triple = { legs: 3 }, quad = { legs: 4 }
const sixes = split([6, 6], 2), thirtyEight = split([6, 6], 1, 'full', 3)

// National divisions. Distinct periods, regional reallocation, licensing
// and other unmodelled conditions are documented in C3B-COVERAGE.md.
league('ALB', 10, { ...quad, championship: 'four' })
lower('ALB.2', 12, 2, { ...four, ...challenge }, triple)
league('AND', [9, 10], triple)
lower('AND.2', [8, 0], 1, challenge, triple)
league('ARM', [10, 12], triple)
lower('ARM.2', [16, 0], 1)
league('AUT', 12, sixes)
lower('AUT.2', [15, 16], 1)
league('AZE', 12, triple)
lower('AZE.2', [10, 0], 1, {}, triple)
lower('AZE.3', [12, 0], 1)
league('BEL', [16, 18])
lower('BEL.2', [17, 15], 1, { playoff: 4, finalLegs: 2 })
league('BIH', 10, quad)
league('BLR', 16)
lower('BLR.2', 18, 2, challenge)
league('BUL', [16, 14], split([6, 8], [2, 1]))
lower('BUL.2', [17, 18], 2, challenge)
league('CRO', 10, quad)
lower('CRO.2', [12, 16], 1)
lower('CRO.3', [16, 0], 1)
league('CYP', 14, split([6, 8], [2, 1]))
add('CYP.2', [16, 0], split([8, 8], 2, 'full', 1))
add('CYP.3', [16, 0], split([8, 8], 2, 'full', 1))
league('CZE', 16, { split: { sizes: [6, 4, 6], legs: [1, 0, 1], carry: 'full', knockout: 1 } })
lower('CZE.2', 16, 1, twoChallenges)
league('DEN', 12, sixes)
lower('DEN.2', 12, 2, {}, sixes)
lower('DEN.3', [0, 12], 2, {}, sixes)
league('ESP', 20, { headGames: 2, closes: '05-22' })
lower('ESP.2', 22, 2, { playoff: 4, finalLegs: 2, higherSeed: 'after-extra-time' }, { headGames: 2, closes: '05-28' })
league('EST', 10, quad)
lower('EST.2', 10, 1, challenge, quad)
lower('EST.3', 10, 2, challenge, quad)
league('FIN', 12, split([6, 6], [2, 1]))
lower('FIN.2', 10, 1, challenge, triple)
league('FRA', 18, { headGames: 2, opens: '08-15', closes: '05-15' })
lower('FRA.2', 18, 2, { ladder: 3, ...challenge }, { headGames: 2, closes: '05-09' })
lower('FRA.3', [17, 18], 2, challenge)
league('FRO', 10, triple)
lower('FRO.2', 10, 2, {}, triple)
add('FRO.3', 11)
league('GEO', 10, quad)
lower('GEO.2', 10, 1, twoChallenges, quad)
lower('GEO.3', 16, 1, twoChallenges)
lower('GEO.4', 16, 3)
league('GER', 18, { opens: '08-21', closes: '05-16' })
lower('GER.2', 18, 2, { ...challenge, incumbentFirst: true }, { closes: '05-17' })
lower('GER.3', 20, 2, challenge, { closes: '05-16' })
league('GIB', [12, 11], split([6, 5], [1, 0]))
league('GRE', 14, split([4, 4, 6], 2, ['full', 'half', 'full']))
add('GRE.2', [0, 16])
league('HUN', 12, triple)
lower('HUN.2', 16, 2)
league('IRL', 10, { ...quad, opens: '02-06', closes: '10-30' })
lower('IRL.2', 10, 1, { playoff: 4, challenge: true, challengeLegs: 1 }, { ...quad, opens: '02-13', closes: '10-16' })
league('ISL', 12, split([6, 6], 1))
lower('ISL.2', 12, 1, { playoff: 4 })
league('ISR', 14, split([6, 8], [2, 1]))
lower('ISR.2', 16, 2, {}, split([8, 8], 1))
league('ITA', 20, { championship: 'tie', relegationTie: 3, closes: '05-20' })
lower('ITA.2', 20, 2, { playoff: 6, finalLegs: 2, higherSeed: 'aggregate', automaticGap: 14 })
league('KAZ', 16)
lower('KAZ.2', 14, 2)
league('KOS', 10, quad)
lower('KOS.2', [18, 0], 2)
lower('KOS.3', [18, 0], 2)
league('LTU', 10, { ...quad, excludeAnnulled: true })
lower('LTU.2', 16, 1, challenge)
add('LTU.3', 15)
league('LUX', 16)
lower('LUX.2', 16, 2, { challenges: 2, challengeLegs: 1 })
league('LVA', 10, quad)
lower('LVA.2', 14, 1, challenge)
league('MDA', 8, split([6, 2], [2, 0], ['meetings-half', 'full'], 3))
league('MKD', [12, 10], quad)
lower('MKD.2', [15, 14], 2, challenge)
league('MLT', 12, { championship: 'periods', order: ['headPoints', 'headGd', 'headGoals', 'gd', 'gf'] })
lower('MLT.2', 16, 2, {}, split([8, 8], 1, 'full', 1))
league('MNE', 10, quad)
lower('MNE.2', [10, 0], 1, twoChallenges, quad)
league('NED', 18)
lower('NED.2', 20, 2, { playoff: 6, ...challenge, finalLegs: 2 })
add('NED.3', 18)
league('NIR', 12, thirtyEight)
lower('NIR.2', [12, 16], 1, challenge, split([8, 8], 1))
lower('NIR.3', [14, 0], 1)
league('NOR', 16, { opens: '03-14', closes: '12-06' })
lower('NOR.2', 16, 2, { ladder: 4, ...challenge }, { opens: '04-06', closes: '11-15' })
league('POL', 18)
lower('POL.2', 18, 2, four)
lower('POL.3', 18, 2, four)
league('POR', 18)
lower('POR.2', 18, 2, challenge)
league('ROU', 16, split([6, 10], [2, 1], 'half'))
lower('ROU.2', 22, 2, twoChallenges, split([6, 8, 8], [2, 1, 1], 'full', 1))
league('RUS', 16)
lower('RUS.2', 18, 2, twoChallenges)
league('SCO', 12, thirtyEight)
lower('SCO.2', 10, 1, { ladder: 3, ladderLegs: 2, ...challenge }, quad)
for (const tier of [3, 4]) lower('SCO.' + tier, 10, 1, { playoff: 4, includeIncumbent: true, finalLegs: 2 }, quad)
league('SMR', 16)
league('SRB', [16, 14], split([6, 8], 1))
lower('SRB.2', 16, 2, {}, split([8, 8], 1))
lower('SWE.2', 16, 2, { ...challenge, ladder: 2, ladderLegs: 2 })
league('SUI', 12, thirtyEight)
lower('SUI.2', 10, 1, challenge, quad)
lower('SUI.3', [18, 0], 1)
league('SVK', 12, sixes)
lower('SVK.2', 16, 1, challenge)
league('SVN', 10, quad)
lower('SVN.2', [16, 0], 1, challenge)
league('TUR', 18)
lower('TUR.2', 20, 2, { playoff: 5 })
league('UKR', 16)
lower('UKR.2', 16, 2, twoChallenges)
league('WAL', [12, 16], split([6, 4, 6], 1))

// Regional competitions have their own tables. Link feeders only where the
// destination is unambiguous. Each selected group supplies its own places.
function groups(prefix: string, suffixes: string, size: Size, format: Format = {}) {
  for (const suffix of suffixes.split(' ')) add(prefix + '.' + suffix, size, format)
}
groups('ALB.3', 'a b', [11, 0])
groups('AUT.3', 'mitte', [16, 0])
groups('AUT.3', 'ost west', [17, 0])
add('BIH.2.fbih', [14, 0], { promotion: { to: 'BIH.1', automatic: 1 } })
add('BIH.2.rs', [13, 0], { promotion: { to: 'BIH.1', automatic: 1 } })
groups('BIH.3', 'fbih-centar fbih-sjever', [16, 0])
add('BIH.3.fbih-jug', [15, 0])
add('BIH.3.fbih-zapad', [13, 0])
groups('BIH.3', 'rs-istok rs-zapad', [14, 0])
for (const [region, size] of Object.entries({ ne: 17, nw: 12, se: 19, sw: 18 })) {
  lower('BUL.3.' + region, [size, 0], 1)
}
add('EST.4', 16, { opens: '03-20', closes: '11-07' })
add('EST.5.se', 14, { opens: '04-01', closes: '10-25' })
groups('CZE.3', 'a b', [17, 0])
add('CZE.3.msfl', [18, 0])
for (const direction of ['north', 'south']) lower('ENG.6.national-league-' + direction, 24, 1, { playoff: 6, semiLegs: 1, homeFinal: true })
groups('ENG.7', 'isthmian northern-premier-league southern-central southern-south', 22)
groups('ENG.8', 'isthmian-north isthmian-south-central isthmian-south-east northern-east northern-midlands northern-west southern-central southern-south', 22)
for (const n of [1, 2]) lower('ESP.3.' + n, 20, 1)
groups('ESP.4', '1 2 3 4 5', 18)
groups('FRA.4', 'a b c', [16, 0])
groups('GER.4', 'nord nordost sudwest west', 18)
add('GER.4.bayern', [18, 19])
groups('HUN.3', 'ne nw se sw', [16, 0])
for (const g of ['a', 'b', 'c']) lower('ITA.3.' + g, 20, 1)
groups('ITA.4', 'a b c d e f g h i', [18, 0])
groups('NED.4', 'a b', [18, 0])
for (const n of [1, 2]) lower('NOR.3.' + n, 14, 1)
groups('POL.4', '1 2 3 4', 18)
groups('POR.3', 'a b', 10)
add('SCO.5.highland', 18)
add('SCO.5.lowland', [18, 0])
add('SCO.5.lowland-east', [0, 16])
add('SCO.5.lowland-west', [0, 17])
groups('SUI.4', '1 2 3', [16, 0])
groups('SVK.3', 'stred vychod', [14, 0])
add('SVK.3.zapad', [16, 0])
add('SVN.3.vzhod', [13, 0])
add('SVN.3.zahod', [14, 0])
for (const g of ['norra', 'sodra']) lower('SWE.3.' + g, 16, 1, challenge)
for (const g of ['north', 'south']) lower('WAL.2.cymru-' + g, 16, 1)

export function domesticRules(start: Start, year: number, c4=true, c45=c4) {
  const rules: Record<string, LeagueRule> = {}
  for (const [code, { size, format }] of Object.entries(definitions)) {
    const host = code.split('.')[0]
    const n = Array.isArray(size) ? size[start === '2026-01-01' ? 0 : 1] : size
    if (!n) continue
    rules[code] = { calendar: summer.has(host) ? 'summer' : 'winter', size: n, provisional: true,
      order: orders[host] ?? ['gd', 'gf'], ...format }
  }
  if (year === 2025) {
    Object.assign(rules['AUT.1'], split([6, 6], 2, 'floor'))
    Object.assign(rules['BEL.1'], split([6, 6, 4], 2, ['half', 'half', 'full']))
  }
  if (year >= 2026) {
    Object.assign(rules['GER.1'], { opens: '08-28', closes: '05-22', winterBreak: { after: 14, last: '12-20', resume: '01-08' } })
    Object.assign(rules['GER.2'], { opens: '08-07', closes: '05-23', winterBreak: { after: 16, last: '12-20', resume: '01-15' } })
    Object.assign(rules['FRA.1'], { opens: '08-21', closes: '05-29', winterBreak: { after: 14, last: '12-13', resume: '01-02' } })
    Object.assign(rules['AUT.1'], { opens: '07-31', closes: '05-23', splitOn: '03-07',
      winterBreak: { after: 17, last: '12-13', resume: '02-05' } })
    Object.assign(rules['AUT.2'], { opens: '07-31', closes: '05-23', winterBreak: { after: 16, last: '12-13', resume: '02-26' } })
  }
  // Do not import future membership into January timelines.
  if (start === '2026-01-01') {
    Object.assign(rules['BUL.1'], split([4, 4, 8], [2, 2, 1]))
    Object.assign(rules['GIB.1'], split([6, 6], 1))
    Object.assign(rules['SRB.1'], split([8, 8], 1))
    Object.assign(rules['WAL.1'], sixes)
    Object.assign(rules['NIR.2'], thirtyEight)
    for (const code of ['CRO.2', 'MKD.1']) Object.assign(rules[code], triple)
  }
  if (c4) {
    const extend = (code:string, size:number, format:Format={}) => {
      rules[code]={ calendar:summer.has(code.split('.')[0])?'summer':'winter', size, provisional:true,
        order:['gd','gf'], ...format }
    }
    if(c45) {
      if(year>=2026) {
        Object.assign(rules['CZE.1'],{opens:'07-25',splitOn:'04-25',closes:'05-30',
          winterBreak:{after:18,last:'12-13',resume:'01-30'}})
        rules['CZE.1'].split={...rules['CZE.1'].split!,chanceLiga:true}
      }
      if(start==='2026-07-01') extend('GIB.1',11,{...split([6,5],1),closes:'04-26'})
      else {
        for(const zone of ['nord','sud']) extend('MDA.3.'+zone,10)
        extend('MLT.3',14,{promotion:{to:'MLT.2',automatic:2}})
        extend('CYP.4',16,{promotion:{to:'CYP.3',automatic:3}})
        extend('MLT.4',12,{promotion:{to:'MLT.3',automatic:2}})
      }
      extend('LTU.4',15,{order:['headPoints','headGd','headGoals','headWins','gd','gf','won','discipline'],
        championship:'titlePool',promotion:{to:'LTU.3',automatic:3}})
      for(const [zone,n] of Object.entries({central:12,east:8,north:10,west:6}))
        extend('LVA.4.'+zone,n,{opens:'04-18',closes:'09-27',order:[...head,'discipline']})
    }
    extend('DEN.3',12,{...sixes,promotion:{to:'DEN.2',automatic:2}})
    extend('DEN.4',12,{...sixes,promotion:{to:'DEN.3',automatic:2}})
    for(const zone of ['a','b']) extend('LVA.3.'+zone,10,{
      closes:'10-03', order:[...head,'discipline'], interzone:zone==='a'?'LVA.3.b':'LVA.3.a'
    })
    extend('FIN.3',12,{...split([6,6],1),promotion:{to:'FIN.2',automatic:1,challenge:true}})
    for (const region of ['a','b','c']) extend('FIN.4.'+region,10,{
      ...split([6,4],[1,2]),promotion:{to:'FIN.3',automatic:0,combined:'bestEight'}})
    if (start==='2026-07-01') {
      extend('BIH.2.fbih',16,{promotion:{to:'BIH.1',automatic:1}})
      extend('MNE.2',10,{...quad,promotion:{to:'MNE.1',automatic:1,challenges:2}})
      extend('AZE.2',10,{...triple,promotion:{to:'AZE.1',automatic:1}})
      extend('CYP.2',16,split([8,8],2,'full',1))
      extend('SVN.2',16,{promotion:{to:'SVN.1',automatic:1,challenge:true}})
      for (const region of ['vzhod','zahod']) extend('SVN.3.'+region,14)
    }
    if(c45 && year>=2026) {
      if(rules['CYP.3']) rules['CYP.3'].promotion={to:'CYP.2',automatic:3}
      rules['CYP.2'].promotion={to:'CYP.1',automatic:3}
      for(const zone of ['vzhod','zahod']) rules['SVN.3.'+zone].promotion={to:'SVN.2',automatic:1}
    }
    rules['ROU.2'].split={...rules['ROU.2'].split!,positions:[
      [1,2,3,4,5,6],[7,10,11,14,15,18,19,22],[8,9,12,13,16,17,20,21]
    ]}
    for (const [code,rule] of Object.entries(rules)) {
      if (code.startsWith('ESP.') && !code.endsWith('Cup')) {
        rule.order=[...head,'discipline']
        rule.twoClubOrder=[null,'headGd','gd','gf','discipline']
        rule.headGames=2
      }
      if (code.startsWith('ESP.3.')) rule.promotion!.combined='cross'
      if (code.startsWith('ITA.3.')) rule.promotion!.combined='national'
      if (code.startsWith('GER.4.')) {
        const contested=year===2025?['bayern','nordost']:['bayern','nord']
        rule.promotion=contested.includes(code.split('.')[2]) ?
          { to:'GER.3',automatic:0,combined:'regionalTie' } : { to:'GER.3',automatic:1 }
      }
    }
    rules['AUT.1'].order=['headPoints','headGd','headGoals','gd','gf','won','awayWins','awayGoals']
    for (const code of ['POR.1','POR.2']) rules[code].order=['headPoints','headGd','gd','won','gf']
    if (year===2025) rules['BEL.1'].split={...rules['BEL.1'].split!,regularRank:true}
    if (start==='2026-07-01') for (const region of ['north','south'])
      rules['WAL.2.cymru-'+region].promotion!.combined='runners'
    rules['NED.2'].promotion={...rules['NED.2'].promotion!,periods:[10,10,9,9],eliminatorLegs:2}
    rules['ITA.2'].playout={bottom:4,gap:4}
    rules['ITA.2'].promotion!.equalFinalExtraTime=true
    rules['SCO.1'].closes=year===2025?'05-17':'05-16'
    if (year===2025) rules['BEL.2'].promotion={to:'BEL.1',automatic:2,expansion:2,playoff:4,finalLegs:2,challenge:true}
    if (year>=2026) {
      rules['BEL.1'].size=18
      rules['BEL.2'].size=15
      rules['BEL.1'].winterBreak={after:18,last:'12-27',resume:'01-11'}
    }
  }
  return rules
}
