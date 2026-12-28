// Run after audit.py --prepare. Same 128px comparison scale as the global pack.
const fs = require('node:fs')
const sharp = require('sharp')
const assert = require('node:assert/strict')
const sha = b => require('node:crypto').createHash('sha256').update(b).digest('hex')
process.chdir(__dirname)
async function run() {
  const pixels = {}
  for (const line of fs.readFileSync('assets.jsonl','utf8').trim().split('\n')) {
    const row = JSON.parse(line)
    if (row.kind === 'external') continue
    let bytes = fs.readFileSync('../../../' + row.path)
    assert.equal(sha(bytes),row.sha256)
    if (row.path.endsWith('.svg')) {
      const svg = bytes.toString()
      const view = svg.match(/<svg[^>]*viewBox="([^"]+)"/)?.[1].split(/[ ,]+/).map(Number)
      if (view && Math.max(...view.slice(2))>4096) {
        const scale = 512/Math.max(view[2],view[3])
        bytes = Buffer.from(svg.replace(/<svg[^>]*>/,tag=>tag.replace(/ (width|height)="[^"]*"/g,'')
          .replace('<svg ',`<svg width="${Math.round(view[2]*scale)}" height="${Math.round(view[3]*scale)}" `)))
      }
    }
    const {data,info} = await sharp(bytes,{failOn:'warning'}).resize(128,128,{fit:'inside',withoutEnlargement:true})
      .toColourspace('srgb').ensureAlpha().raw().toBuffer({resolveWithObject:true})
    assert(info.channels === 4 && Math.min(info.width,info.height)>1 && data.some((v,i)=>i%4===3 && v>20),row.path)
    pixels[row.sha256] = sha(Buffer.concat([Buffer.from([info.width,info.height]),data]))
  }
  if (process.argv.includes('--check')) assert.deepEqual(pixels,require('./pixels.json'))
  else fs.writeFileSync('pixels.json',JSON.stringify(pixels,null,1)+'\n')
  console.log('Decoded',Object.keys(pixels).length,'distinct files using sharp',sharp.versions.sharp,sharp.versions.vips)
}
run().catch(err=>{console.error(err);process.exitCode=1})
