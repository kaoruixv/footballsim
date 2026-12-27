// Progress reflects completed work, never elapsed-time estimates.
export type TimelineProgress={label:string;date?:string;target?:string;completed?:number;total?:number;unit?:string};
export type ReportProgress=(progress:TimelineProgress)=>void;

export function progressReporter(send:ReportProgress):ReportProgress {
  let last=0, label='';
  return progress=>{
    const now=performance.now();
    if(progress.label!==label||now-last>=150||(progress.date!==undefined&&progress.date===progress.target)||(progress.total!==undefined&&progress.completed===progress.total)){
      last=now;label=progress.label;send(progress);
    }
  };
}

// Dates are actual simulation checkpoints, so a bar describes only this
// calendar phase, not a guessed percentage of end-to-end execution.
export function calendarProgress(label:string,from:string,date:string,target:string):TimelineProgress{
  const total=Math.max(0,Math.round((Date.parse(target)-Date.parse(from))/86400000));
  const completed=Math.max(0,Math.min(total,Math.round((Date.parse(date)-Date.parse(from))/86400000)));
  return {label,date,target,completed,total,unit:'days'};
}
