// Workers, development and engine tests run synchronous simulations.
import records from './historical/nationalSelections.csv?raw'

export function selectionRecords(){return records}
export async function prepareSelections(){}
