import { useEffect, useRef } from 'react';
import { ArrowUpRight, Orbit, X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { T } from './locale.ts';

export function Brand({small=false}:{small?:boolean}) {
  return <span className={'brand'+(small?' brand-small':'')}><span className="brand-icon"><Orbit size={21}/></span><span>Telegram <b>Wrapped</b></span></span>;
}
export function Modal({title,children,onClose,t,wide=false}:{title:string;children:ReactNode;onClose:()=>void;t:T;wide?:boolean}) {
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const dialog=ref.current;
    dialog?.showModal();
    return ()=>{dialog?.close();};
  },[]);
  return <dialog ref={ref} className={'dialog '+(wide?'dialog-wide':'')} onCancel={e=>{e.preventDefault();onClose();}}
    onClick={e=>{if(e.target===e.currentTarget){const r=e.currentTarget.getBoundingClientRect();
      if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) onClose();}}}>
    <div className="dialog-head"><h2>{title}</h2><button className="icon-btn" aria-label={t('Закрыть','Close')} onClick={onClose}><X size={20}/></button></div>
    {children}
  </dialog>;
}
export function Empty({t,children}:{t:T;children?:ReactNode}) {
  return <div className="empty"><Orbit size={30}/><strong>{t('Недостаточно данных','Insufficient data')}</strong>{children}</div>;
}
export function External({href,children}:{href:string;children:ReactNode}) {
  return <a className="text-link" href={href} target="_blank" rel="noreferrer">{children}<ArrowUpRight size={14}/></a>;
}
