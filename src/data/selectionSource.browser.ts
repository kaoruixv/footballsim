// The production start screen can show scenarios without opening any squad.
// Never let simulation or recovery proceed with an empty evidence set.
let records:string|undefined
export async function prepareSelections(){
  records??=(await import('./historical/nationalSelections.csv?raw')).default
}
export function selectionRecords(){
  if(!records)throw new Error('National squad records have not loaded.')
  return records
}
