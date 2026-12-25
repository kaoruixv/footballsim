import type {ReactNode} from 'react';

/** Shared fixture row; callers supply team identity (flag or crest) and score. */
export function FixtureScoreline({home,away,score,className=''}:{home:ReactNode;away:ReactNode;score:ReactNode;className?:string}){
  return <div className={'grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 '+className}>
    {home}{score}{away}
  </div>;
}
