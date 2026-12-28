// An interrupted edit needs only UI coordinates, never a copy of the save.
// Keep the checkpoint in this tab (not the shared save/database).
export type EditResume={
  id:string; competition:string; season:string; selected:string; single?:string;
  filter:string; team:string; limit:number; scroll:number; pinsOpen:boolean;
};
const key=(combined:boolean)=>'footballsim.club-edit-resume.v1:'+(combined?'combined':'clubs');
export function readEditResume(combined:boolean):EditResume|undefined{
  try {
    const raw=sessionStorage.getItem(key(combined));
    if(!raw)return;
    const value=JSON.parse(raw);
    if(value&&typeof value.id==='string'&&typeof value.competition==='string'&&
      typeof value.season==='string'&&typeof value.selected==='string'&&
      (value.single===undefined||typeof value.single==='string')&&
      ['all','played','upcoming','edits'].includes(value.filter)&&typeof value.team==='string'&&
      Number.isSafeInteger(value.limit)&&value.limit>=40&&
      Number.isFinite(value.scroll)&&value.scroll>=0&&typeof value.pinsOpen==='boolean')return value;
  }catch{/* Storage is optional. */}
}
export function writeEditResume(combined:boolean,value:EditResume){
  try{sessionStorage.setItem(key(combined),JSON.stringify(value))}catch{/* Storage is optional. */}
}
export function clearEditResume(combined:boolean){
  try{sessionStorage.removeItem(key(combined))}catch{/* Storage is optional. */}
}
