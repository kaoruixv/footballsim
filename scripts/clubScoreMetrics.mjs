export const mean=(rows,fn)=>rows.reduce((s,r)=>s+fn(r),0)/rows.length

export function summary(games){
  const metrics={n:games.length,goals:mean(games,g=>g.hg+g.ag)}
  for(const [label,fn] of Object.entries({
    home:g=>g.hg>g.ag,draw:g=>g.hg===g.ag,away:g=>g.hg<g.ag,
    nil:g=>g.hg+g.ag===0,one:g=>g.hg+g.ag===1,two:g=>g.hg+g.ag===2,
    three:g=>g.hg+g.ag===3,fourPlus:g=>g.hg+g.ag>=4,wide:g=>Math.abs(g.hg-g.ag)>=3
  }))metrics[label]=mean(games,g=>Number(fn(g)))
  return metrics
}
