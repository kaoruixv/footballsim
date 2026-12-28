import {useLayoutEffect,useRef,type ReactNode} from 'react';

// Native modality makes the underlying application (including lower dialogs)
// inert. Close before React detaches the node so the browser can restore focus.
export function Modal({title,onClose,children,className='overlay'}:{
  title:string;onClose:()=>void;children:ReactNode;className?:string;
}){
  const ref=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const node=ref.current!;
    const opener=document.activeElement;
    node.showModal();
    node.querySelector<HTMLElement>('[data-initial-focus]')?.focus({preventScroll:true});
    return ()=>{
      node.close();
      if(opener instanceof HTMLElement && opener.isConnected && opener!==document.body) {
        opener.focus({preventScroll:true});
      }
      // A completed action can remove its own trigger. Never steal focus
      // from another sheet that opened as part of the same transition.
      queueMicrotask(()=>{
        if(document.activeElement!==document.body) return;
        const top=Array.from(document.querySelectorAll('dialog[open]')).at(-1);
        const fallback=top?.querySelector<HTMLElement>('button:enabled') ??
          document.querySelector<HTMLElement>('.command-bar h1, .launch-page h1');
        fallback?.focus({preventScroll:true});
      });
    };
  },[]);
  return <dialog className={className} ref={ref} aria-label={title} onCancel={event=>{
    event.preventDefault();
    event.stopPropagation();
    onClose();
  }}>{children}</dialog>;
}
