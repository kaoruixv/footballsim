import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,realpathSync,writeFileSync,mkdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';

export const markerName = 'PRIVATE-ARTWORK-PREVIEW.txt';
export const sha256Hex = bytes => createHash('sha256').update(bytes).digest('hex');

export function loadPrivateArtwork(root,manifestPath) {
  assert(!process.env.CI,'Private artwork is not allowed in CI');
  const json=path=>JSON.parse(readFileSync(path,'utf8'));
  const mappingFile=realpathSync(resolve(root,'src/data/competitionLogos.json'));
  const organizersFile=realpathSync(resolve(root,'src/data/competitionOrganizerAliases.json'));
  const base=json(mappingFile), pending=json(resolve(root,'src/data/competitionArtworkPending.json'));
  const manifest=realpathSync(manifestPath), manifestBytes=readFileSync(manifest);
  const rows=JSON.parse(manifestBytes);
  assert(Array.isArray(rows)&&rows.length>0,'Missing private artwork entries');
  const seen=new Set(), files=new Set(Object.values(base)), additions={}, byFile=new Map(), organizers=[], activeRows=[];
  for(const row of rows){
    assert(row.role==='playable'&&row.publicationCleared===false,'Private-only playable artwork required');
    assert(typeof row.code==='string'&&!seen.has(row.code),'Duplicate private ID');
    seen.add(row.code);
    assert(/^private-[a-z0-9-]+\.png$/.test(row.file)&&!files.has(row.file),'Invalid or duplicate private filename');
    files.add(row.file);
    assert(typeof row.source==='string'&&row.source&&typeof row.identityEvidence==='string'&&row.identityEvidence,'Missing artwork provenance');
    const data=readFileSync(resolve(dirname(manifest),'competition-assets',row.file));
    assert(data.subarray(0,8).toString('hex')==='89504e470d0a1a0a','Invalid PNG '+row.code);
    assert.equal(sha256Hex(data),row.sha256,'Private artwork hash mismatch '+row.code);
    if(Object.hasOwn(base,row.code))continue; // Preserve the newer public assignment.
    assert(Object.hasOwn(pending,row.code),'Unknown pending competition '+row.code);
    additions[row.code]=row.file; byFile.set(row.file,data); activeRows.push(row);
    if(row.artworkKind==='organizer')organizers.push(row.code);
  }
  const marker=JSON.stringify({classification:'LOCAL PRIVATE ARTWORK ONLY — NOT FOR PUBLICATION',manifestSha256:sha256Hex(manifestBytes),privateCompetitionCodes:Object.keys(additions),organizerFallbackCodes:organizers},null,2)+'\n';
  return {mappingFile,organizersFile,logos:{...base,...additions},additions,organizers,byFile,activeRows,marker};
}

export function privateArtworkPlugin(art,outDir) {
  return {
    name:'footballsim-private-artwork-build',
    apply:'build', enforce:'pre',
    transform(code,id){
      if(id===art.mappingFile)return JSON.stringify(art.logos);
      if(id===art.organizersFile)return JSON.stringify([...new Set([...JSON.parse(code),...art.organizers])]);
    },
    transformIndexHtml(html){
      return html.replace(/<script async src="https:\/\/www\.googletagmanager\.com[^"]*"><\/script>/,'')
        .replace('</head>','<meta name="robots" content="noindex,nofollow" />\n</head>');
    },
    writeBundle(){
      const target=resolve(outDir,'competition-logos');
      mkdirSync(target,{recursive:true});
      for(const [file,data] of art.byFile)writeFileSync(resolve(target,file),data,{flag:'wx'});
      writeFileSync(resolve(outDir,markerName),art.marker,{flag:'wx'});
    }
  };
}
