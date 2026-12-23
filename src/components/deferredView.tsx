import {useEffect,useState,type ComponentType} from 'react';

// Keep navigation, recovery and the current timeline mounted if a chunk fails.
export function deferredView<P extends object>(load:()=>Promise<ComponentType<P>>){
  let loaded:ComponentType<P>|undefined;
  return function DeferredView(props:P){
    const [View,setView]=useState(()=>loaded);
    const [failed,setFailed]=useState(false);
    useEffect(()=>{
      if(View || failed) return;
      let active=true;
      load().then(component=>{
        loaded=component;
        if(active) setView(()=>component);
      },()=>{if(active)setFailed(true)});
      return ()=>{active=false};
    },[View,failed]);
    if(View) return <View {...props}/>;
    if(!failed) return <p role="status" className="p-4">Loading view…</p>;
    return <div role="alert" className="rounded-lg border border-line p-4">
      <p>Couldn’t load this view. Check your connection and try again.</p>
      <button className="fm-btn mt-2" onClick={()=>setFailed(false)}>Retry loading</button>
    </div>;
  };
}
