import type {TimelineState} from '../types';
import type {Timeline} from './saves';

export type NationalReceipt=Pick<Timeline,'id'|'revision'|'saved'>;

// The matching committed revision can restore an omitted prefix, even if
// the worker cache was evicted. Never infer identity from archived IDs alone.
export function nationalArchiveRequest(base:TimelineState,world:TimelineState){
  let archivePrefix=0;
  while(archivePrefix<base.tournaments.length&&base.tournaments[archivePrefix]===world.tournaments[archivePrefix])archivePrefix++;
  return {archivePrefix,world:archivePrefix?{...world,tournaments:world.tournaments.slice(archivePrefix)}:world};
}

export function restoreNationalArchive(base:Timeline,world:TimelineState,archivePrefix:number){
  if(!base.national||!Number.isSafeInteger(archivePrefix)||archivePrefix<0||archivePrefix>base.national.world.tournaments.length)
    throw new Error('Invalid national archive prefix.');
  return archivePrefix?{...world,tournaments:base.national.world.tournaments.slice(0,archivePrefix).concat(world.tournaments)}:world;
}

export function applyNationalReceipt(base:Timeline,world:TimelineState,receipt:NationalReceipt):Timeline{
  const {id,revision,saved}=receipt;
  if(!base.national||id!==base.id||revision!==base.revision+1||!Number.isFinite(saved))
    throw new Error('Unexpected national save receipt.');
  return {...base,revision,saved,national:{...base.national,world}};
}
