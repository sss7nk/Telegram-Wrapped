import { useEffect, useState } from 'react';
import { Maximize, Minus, Square, X } from 'lucide-react';
import type { T } from '../ui/locale.ts';
export function Titlebar({t}:{t:T}) {
  const native=window.wrappedNative;
  const [maximized,setMaximized]=useState(false);
  useEffect(()=>native?.onState(state=>{
    setMaximized(state.maximized);
    document.documentElement.dataset.fullscreen=String(state.fullscreen);
  }),[native]);
  if(!native)return null;
  return <div className="titlebar" aria-label="Telegram Wrapped"><span><img src="./mark.svg" alt=""/>Telegram Wrapped</span>
    <div><button onClick={()=>void native.control('minimize')} aria-label={t('Свернуть окно','Minimize window')}><Minus size={16}/></button>
    <button onClick={()=>void native.control('maximize')} aria-label={maximized?t('Восстановить окно','Restore window'):t('Развернуть окно','Maximize window')}>{maximized?<Maximize size={13}/>:<Square size={13}/>}</button>
    <button data-close onClick={()=>void native.control('close')} aria-label={t('Закрыть окно','Close window')}><X size={16}/></button></div>
  </div>;
}
