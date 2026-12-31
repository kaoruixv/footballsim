import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'

const server = await createServer({
  optimizeDeps: {noDiscovery: true},
  server: {middlewareMode: true, hmr: false, ws: false},
  appType: 'custom',
})

try {
  const {expansionPack} = await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts')
  const {validatePack} = await server.ssrLoadModule('/src/club/database.ts')
  const {create, apply, clubEngine} = await server.ssrLoadModule('/src/engine/club/index.ts')
  const options = {domesticVersion: 7, domesticPolicy: 'selective-v9', eloPolicy: 'half-year-v6', eligibilityPolicy: 'final-parent-v1'}
  const srb3Codes = [
    'SRB.3.srpska-liga-beograd',
    'SRB.3.srpska-liga-istok',
    'SRB.3.srpska-liga-vojvodina',
    'SRB.3.srpska-liga-zapad',
  ]

  // 1. Serbia T3 activation, FSS contraction, promotion & territorial routing
  for (const start of ['2026-01-01', '2026-07-01']) {
    const core = code => JSON.parse(readFileSync(`club-data/c0-18/${start}/core/${code}.json`))
    const srb3Packs = srb3Codes.map(code => {
      const pack = expansionPack(start, code)
      assert(pack, `Missing expansionPack for ${start} ${code}`)
      assert(validatePack(pack, start, code))
      return pack
    })
    assert.equal(srb3Packs.reduce((n, p) => n + Object.keys(p.clubs).length, 0), 62)
    const packs = [core('SRB.1'), core('SRB.2'), ...srb3Packs]
    const settings = Object.fromEntries(packs.map(p => [p.competition, 'background']))
    const initial = create(packs, 29, settings, options)
    const end = apply(initial, {type: 'advance', through: '2030-07-01'})
    const get = (code, year) => end.editions.find(e => e.competition === code && parseInt(e.season, 10) === year)

    if (start === '2026-01-01') {
      assert(get('SRB.1', 2025)?.complete)
      assert(get('SRB.2', 2025)?.deferred)
      assert(srb3Codes.every(c => get(c, 2025)?.deferred))
    }
    for (let y = 2026; y <= 2028; y++) {
      const s1 = get('SRB.1', y)
      const s2 = get('SRB.2', y)
      const s3 = srb3Codes.map(c => get(c, y))
      assert(s1?.complete && s2?.complete && s3.every(e => e?.complete), `Incomplete SRB season ${start} ${y}`)
      const expectedS1 = y === 2025 ? 16 : y === 2026 ? 14 : 12
      const expectedS2 = y < 2028 ? 16 : 14
      assert.equal(s1.table.length, expectedS1, `SRB.1 size ${start} ${y}`)
      assert.equal(s2.table.length, expectedS2, `SRB.2 size ${start} ${y}`)
      const allClubs = [s1, s2, ...s3].flatMap(e => e.table.map(r => r.club))
      assert.equal(new Set(allClubs).size, allClubs.length, `Duplicate club in SRB pyramid ${start} ${y}`)
      const promotedFromS3 = s3.flatMap(e => e.movements.filter(m => m.kind === 'promotion' && m.target === 'SRB.2').map(m => m.club))
      assert.equal(promotedFromS3.length, 4, `Expected 4 SRB.3 promotions in ${start} ${y}`)
      const nextS2 = get('SRB.2', y + 1)
      if (nextS2) {
        const nextS2Set = new Set(nextS2.table.map(r => r.club))
        assert(promotedFromS3.every(id => nextS2Set.has(id)), `Promoted SRB.3 clubs missing from SRB.2 ${y + 1}`)
      }
    }
    clubEngine.validate(JSON.parse(JSON.stringify(end)), start, settings)
    console.log(`PASS SRB.3 (${start}): 4 regional groups, FSS contraction (16->14->12 / 16->14), promotions & validation`)
  }

  // 2. Greece T3 January (GRE.3.1-GRE.3.6, 72 verified clubs) integrated into gammaExchange
  const jan = '2026-01-01'
  const readJan = code => JSON.parse(readFileSync(`club-data/c0-18/${jan}/core/${code}.json`))
  const gre3Codes = [1, 2, 3, 4, 5, 6].map(i => `GRE.3.${i}`)
  const gre3Packs = gre3Codes.map(code => {
    const pack = expansionPack(jan, code)
    assert(pack, `Missing GRE Jan pack ${code}`)
    assert(validatePack(pack, jan, code))
    assert.equal(Object.keys(pack.clubs).length, 12)
    return pack
  })
  assert.equal(gre3Packs.reduce((n, p) => n + Object.keys(p.clubs).length, 0), 72)
  const grePacks = [readJan('GRE.1'), readJan('GRE.2.a'), readJan('GRE.2.b'), ...gre3Packs]
  const greSettings = Object.fromEntries(grePacks.map(p => [p.competition, 'background']))
  const greInit = create(grePacks, 19, greSettings, options)
  const greEnd = apply(greInit, {type: 'advance', through: '2027-07-01'})
  const getGre = (code, year) => greEnd.editions.find(e => e.competition === code && parseInt(e.season, 10) === year)
  const sl2a = getGre('GRE.2.a', 2025)
  const sl2b = getGre('GRE.2.b', 2025)
  assert(sl2a?.complete && sl2b?.complete)
  const promo1 = sl2a.phaseTables['gamma-promotion-1']
  const promo2 = sl2b.phaseTables['gamma-promotion-2']
  assert.equal(promo1?.length, 4)
  assert.equal(promo2?.length, 4)
  const greJanIds = new Set(gre3Packs.flatMap(p => Object.keys(p.clubs)))
  assert(promo1.every(r => greJanIds.has(r.club)), 'gamma-promotion-1 entrant outside verified 72-club GRE.3.1-6 roster')
  assert(promo2.every(r => greJanIds.has(r.club)), 'gamma-promotion-2 entrant outside verified 72-club GRE.3.1-6 roster')
  assert.equal(getGre('GRE.2.a', 2026).table.length, 16)
  clubEngine.validate(JSON.parse(JSON.stringify(greEnd)), jan, greSettings)
  console.log('PASS GRE.3.1-GRE.3.6 January (72 clubs): explicit regional tables feed gammaExchange & SL2 16-club rollover')

  // 3. Audit manifest check for 15 BIH/BUL/HUN July cutoff divisions
  const audit = JSON.parse(readFileSync('research/east/depth161/bih-bul-hun-july-audit.json', 'utf8'))
  assert.equal(audit.totalDivisions, 15)
  assert.equal(audit.byAssociation.BIH.divisions, 7)
  assert.equal(audit.byAssociation.BUL.divisions, 4)
  assert.equal(audit.byAssociation.HUN.divisions, 4)
  console.log(`PASS BIH/BUL/HUN July audit: ${audit.totalDivisions} divisions, ${audit.totalClubs} clubs verified`)
} finally {
  await server.close()
}
