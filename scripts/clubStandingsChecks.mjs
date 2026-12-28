import assert from 'node:assert/strict'

// Romanian split tables display the carry adjustment beside effective points.
export async function checkSplitPoints(tables){
  const stats=await tables.locator('tbody tr').evaluateAll(rows=>rows.map(({cells})=>[
    cells[4].textContent,cells[5].textContent,cells[10].textContent
  ]))
  assert(stats.length>0)
  for(const [wins,draws,points] of stats){
    const match=/^(\d+)(?:\(([+-]\d+)\))?$/.exec(points)
    assert(match,points)
    assert.equal(Number(match[1]),3*Number(wins)+Number(draws)+Number(match[2]??0))
  }
}
