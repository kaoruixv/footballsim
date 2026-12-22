import {useEffect,useRef,type ReactNode} from 'react';

// Native modality keeps keyboard focus inside the uppermost sheet, including
// when a country profile is opened from the archive.
export function Modal({title,onClose,children}:{title:string;onClose:()=>void;children:ReactNode}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const node=ref.current!;
    node.showModal();
    return ()=>node.close();
  },[]);
  return <dialog className="overlay" ref={ref} aria-label={title} onCancel={event=>{
    event.preventDefault();
    onClose();
  }}>{children}</dialog>;
}
