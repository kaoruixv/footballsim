// Local research only. The runtime retains its pinned assets.
const sharp = require('sharp'), fs = require('fs'), path = require('path')
const sha = b => require('crypto').createHash('sha256').update(b).digest('hex')
process.chdir(path.resolve(__dirname, '../../..'))
const dirs = ['club-data/c0-18/crests','public/competition-logos','research/db150/logos/new']
const files = dirs.flatMap(dir => fs.readdirSync(dir).filter(n=>!n.startsWith('.')).map(n=>dir+'/'+n)).sort()
const packed = new Map(), rows = {}, dest = process.argv[2]
if (!dest) throw Error('Specify private output directory')
fs.mkdirSync(dest,{recursive:true})
async function encode(file) {
  const b = fs.readFileSync(file), id = sha(b)
  try {
    // Some vector viewBoxes are more than 150,000 units wide. Bound the
    // intrinsic viewport before rasterization, without changing the source.
    let input = b
    if (file.endsWith('.svg')) {
      const svg = b.toString()
      const view = svg.match(/<svg[^>]*viewBox="([^"]+)"/)?.[1].split(/[ ,]+/).map(Number)
      if (view && Math.max(...view.slice(2))>4096) {
        const scale = 512/Math.max(view[2],view[3])
        input = Buffer.from(svg.replace(/<svg[^>]*>/,tag=>tag.replace(/ (width|height)="[^"]*"/g,'')
          .replace('<svg ',`<svg width="${Math.round(view[2]*scale)}" height="${Math.round(view[3]*scale)}" `)))
      }
    }
    const {data,info} = await sharp(input,{failOn:'warning'}).resize(128,128,{fit:'inside',withoutEnlargement:true})
      .toColourspace('srgb').ensureAlpha().raw().toBuffer({resolveWithObject:true})
    const {width,height,channels} = info
    if (channels!==4 || Math.min(width,height)<2 || !data.some((v,i)=>i%4===3 && v>20)) throw Error('empty')
    const pixel = sha(Buffer.concat([Buffer.from([width,height]),data]))
    const out = await sharp(data,{raw:{width,height,channels}}).webp({quality:88,effort:4}).toBuffer()
    const hash = sha(out)
    const check = await sharp(out).raw().toBuffer({resolveWithObject:true})
    if(check.info.width!==width || check.info.height!==height) throw Error('dimensions')
    if(!packed.has(hash)) {
      fs.writeFileSync(path.join(dest,hash+'.webp'),out)
      packed.set(hash,out.length)
    }
    rows[file]=[id,b.length,pixel,hash,out.length]
  } catch(e) {console.error(file,e.message.slice(0,120));rows[file]=[id,b.length,null,null,0]}
}
async function worker(){while(files.length) await encode(files.pop())}
Promise.all(Array.from({length:6},worker)).then(()=>{
  fs.writeFileSync(path.join(__dirname,'assets.json'),JSON.stringify(Object.fromEntries(Object.keys(rows).sort().map(k=>[k,rows[k]])),null,0).replaceAll('],"','],\n"')+'\n')
  console.log(Object.keys(rows).length, packed.size, [...packed.values()].reduce((a,b)=>a+b,0))
})
