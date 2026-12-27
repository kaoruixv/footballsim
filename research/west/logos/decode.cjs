// Optional independent decode test with the integration workstream's sharp dependency.
const sharp = require('sharp')
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const sources = require('./sources.json')
const queue = Object.entries(sources)
const pixels = new Map()
async function worker() {
  while (queue.length) {
    const [id, src] = queue.pop()
    let b = fs.readFileSync(path.resolve(__dirname, '../../..', src.path))
    if (src.path.endsWith('.svg')) {
      const s = b.toString()
      const view = s.match(/<svg[^>]*viewBox="([^"]+)"/)?.[1].split(/[ ,]+/).map(Number)
      if (view && Math.max(...view.slice(2)) > 4096) {
        const k = 512 / Math.max(view[2], view[3])
        b = Buffer.from(s.replace(/<svg[^>]*>/, t => t.replace(/ (width|height)="[^"]*"/g,'')
          .replace('<svg ', '<svg width="'+Math.round(view[2]*k)+'" height="'+Math.round(view[3]*k)+'" ')))
      }
    }
    const data = await sharp(b, {failOn:'warning'}).resize(96,96,{fit:'contain',background:'#00000000'})
      .toColourspace('srgb').ensureAlpha().raw().toBuffer()
    if (!data.some((x,i)=>i%4===3 && x>20)) throw Error('Blank asset '+id)
    const key = crypto.createHash('sha256').update(data).digest('hex')
    if (!pixels.has(key)) pixels.set(key, [])
    pixels.get(key).push(id)
  }
}
Promise.all(Array.from({length:4},worker)).then(()=>{
  const duplicates = [...pixels.values()].filter(a=>a.length>1).map(a=>a.sort()).sort()
  console.log('Decoded',Object.keys(sources).length,'assets,',pixels.size,'distinct previews')
  for(const ids of duplicates) console.log(ids.map(id=>sources[id].sourceLabel||sources[id].path))
}).catch(e=>{console.error(e);process.exitCode=1})
