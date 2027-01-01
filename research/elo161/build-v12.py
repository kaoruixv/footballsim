"""Rebuild V12 from the owner-approved, pinned cross-league review."""
import json,pathlib,hashlib,collections
root=pathlib.Path(__file__).resolve().parents[2]; src=root/'src/engine/club'; research=root/'research/elo161'
load=lambda p:json.loads(p.read_bytes())
hashfile=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
input=load(research/'v12-reviewed-input.json')
v10=load(src/'eloSnapshotsV10.json'); v11=load(src/'eloSnapshotsV11.json')
v8=load(src/'eloRatingsV8.json'); anchors={**load(src/'eloGlobalV9.json'),**v8}
manual=load(research/'v11-input.json')['manual']
assert set(v10)==set(anchors) and len(v10)==input['registry_ids']==16049
assert hashfile(research/'v12-league-review.csv')==input['source_sha256']['footballsim_161_elo_global_reaudit_leagues.csv']
rows={}; counts=[0]*4; groups=collections.Counter(); assocs=collections.Counter()
for i,x in sorted(input['reviewed'].items()):
 assert i in v10 and i not in v8 and i not in manual
 before=v11.get(i,[v10[i][0],*anchors[i],v10[i][1]])
 after=x['after']; assert before==x['before'] and before!=after
 assert len(after)==4 and all((a is None)==(b is None) and (b is None or 350<=b<=2400) for a,b in zip(before,after))
 assert x['status'].startswith('PROPOSED') and 'ofc_pro' not in x['group']
 for j,(a,b) in enumerate(zip(before,after)):counts[j]+=a!=b
 # A normal structural shift preserves existing temporal changes.
 if 'constant offset' in x['status']:
  diffs={round(b-a,2) for a,b in zip(before,after) if a is not None}
  assert len(diffs)==1 and next(iter(diffs))<0
 rows[i]=after; groups[x['group']]+=1;assocs[x['association']]+=1
assert len(rows)==1301 and len(assocs)==56 and len(groups)==105
def write(p,data):p.write_text(json.dumps(data,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n')
out=src/'eloSnapshotsV12.json';write(out,rows)
audit={'baseline':input['baseline'],'registry_ids':len(v10),'changed_ids':len(rows),'changed_per_date':counts,'associations':dict(assocs),'groups':dict(groups),'input_sha256':hashfile(research/'v12-reviewed-input.json'),'overlay_sha256':hashfile(out),'source_sha256':input['source_sha256'],'v11_sha256':hashfile(src/'eloSnapshotsV11.json'),'notes':'Provisional owner-approved structural priors on existing IDs only. No missing-rating imputation or membership edits. V11 and old saves unchanged. Continental exceptions and earlier reviewed anchors preserved.'}
write(research/'v12-audit.json',audit)
print(f"V12: {len(rows)} IDs, {len(assocs)} associations, {len(groups)} groups, changes {counts}")
