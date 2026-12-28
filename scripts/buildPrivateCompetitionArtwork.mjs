import assert from 'node:assert/strict';
import {resolve,dirname} from 'node:path';
import {lstatSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {build} from 'vite';
import {loadPrivateArtwork,privateArtworkPlugin} from './privateCompetitionArtwork.mjs';
import {execFileSync} from 'node:child_process';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const args=process.argv.slice(2);
assert(args.length===1,'Usage: node scripts/buildPrivateCompetitionArtwork.mjs /path/to/manifest.json');
const manifest=resolve(args[0]);
const art=loadPrivateArtwork(root,manifest);
const outDir=resolve(root,'dist-private'); // Never use dist, which is the public release path.
assert(!lstatSync(outDir,{throwIfNoEntry:false})?.isSymbolicLink(),'Refusing symlinked private build destination');
execFileSync(process.execPath,[resolve(root,'node_modules/typescript/bin/tsc'),'-b'],{cwd:root,stdio:'inherit'});
await build({root,configFile:resolve(root,'vite.config.ts'),plugins:[privateArtworkPlugin(art,outDir)],build:{outDir,emptyOutDir:true}});
execFileSync(process.execPath,[resolve(root,'scripts/releaseCheck.mjs'),'--local-artwork-preview','--private-competition-manifest='+manifest,'dist-private'],{cwd:root,stdio:'inherit'});
console.log('PRIVATE LOCAL CANDIDATE ONLY:',outDir,Object.keys(art.additions).length,'additional competition artwork assignments');
