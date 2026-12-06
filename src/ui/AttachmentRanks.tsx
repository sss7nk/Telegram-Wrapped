import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Film, Image, Mic, Play, Sticker } from 'lucide-react';
import { attachmentKinds, attachmentMime } from '../data/media.ts';
import type { AttachmentKind, AttachmentRank, AttachmentSource } from '../data/media.ts';
import type { Stats } from '../data/model.ts';
import { dayLabel, number, seconds, translator } from './locale.ts';
import type { Language, T } from './locale.ts';
import { Modal } from './kit.tsx';

async function stickerAnimation(blob:Blob) {
  const reader=blob.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let text='', size=0;
  try {
    while(true) {
      const {done,value}=await reader.read();
      if(done)break;
      size+=value.length;
      if(size>512*1024)throw new Error('Animation exceeds preview limit');
      text+=decoder.decode(value,{stream:true});
    }
    text+=decoder.decode();
  }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  const data=JSON.parse(text);
  if(!data||typeof data!=='object'||!Array.isArray(data.layers)||
      ![data.w,data.h].every(n=>Number.isInteger(n)&&n>0&&n<=512)||
      !Number.isFinite(data.fr)||data.fr<1||data.fr>120||
      !Number.isFinite(data.ip)||data.ip<0||!Number.isFinite(data.op)||data.op<=data.ip||data.op>720||
      data.fonts||data.chars||data.segments||
      (data.assets!==undefined&&(!Array.isArray(data.assets)||data.assets.some((x:Record<string,unknown>)=>
        !x||!Array.isArray(x.layers)||x.p!==undefined||x.u!==undefined))))throw new Error('Unsupported sticker');
  const inspect=(node:unknown,depth:number)=>{
    if(depth>32)throw new Error('Animation exceeds nesting limit');
    if(!node||typeof node!=='object')return;
    for(const [key,value] of Object.entries(node)){
      if(key==='__proto__'||key==='constructor'||key==='prototype'||key==='x'&&typeof value==='string')
        throw new Error('Unsupported animation property');
      inspect(value,depth+1);
    }
  };
  inspect(data,0);
  // Telegram stickers are vector shape animations. Exclude cyclic precomposition references.
  const assets=new Map<string,Record<string,unknown>[]>((data.assets??[]).map((a:{id:string;layers:Record<string,unknown>[]})=>[a.id,a.layers]));
  const done=new Set<string>();
  const visit=(layers:Record<string,unknown>[],visiting=new Set<string>())=>{
    const parents=new Map(layers.map(layer=>[layer?.ind,layer?.parent]));
    for(const layer of layers){
      if(!layer||![0,1,3,4].includes(Number(layer.ty)))throw new Error('Unsupported layer');
      const ancestry=new Set();
      let parent=layer.parent;
      while(parent!==undefined&&parents.has(parent)){
        if(ancestry.has(parent)||ancestry.size>=32)throw new Error('Invalid layer parents');
        ancestry.add(parent);
        parent=parents.get(parent);
      }
      if(layer.ty!==0)continue;
      const id=String(layer.refId), children=assets.get(id);
      if(!children||visiting.has(id)||visiting.size>=12)throw new Error('Invalid vector composition');
      if(done.has(id))continue;
      visiting.add(id);visit(children,visiting);visiting.delete(id);done.add(id);
    }
  };
  visit(data.layers);
  return data;
}

function useAttachmentUrl(source:AttachmentSource|undefined) {
  const [url,setUrl]=useState('');
  useEffect(()=>{
    if(!source||'url' in source)return;
    const objectUrl=URL.createObjectURL(source.file.slice(0,source.file.size,attachmentMime[source.format]));
    setUrl(objectUrl);
    return ()=>URL.revokeObjectURL(objectUrl);
  },[source]);
  return source&&'url' in source?source.url:url;
}

function AttachmentPreview({item,label,t}:{item:AttachmentRank;label:string;t:T}) {
  const [failed,setFailed]=useState(false),stage=useRef<HTMLDivElement>(null);
  const {source}=item, url=useAttachmentUrl(source), thumb=useAttachmentUrl(item.thumbnail);
  const mime=attachmentMime[source.format];
  useEffect(()=>{
    if(source.format!=='tgs')return;
    const controller=new AbortController();
    let dispose:(()=>void)|undefined;
    async function load() {
      const read=async()=>{
        if('file' in source)return source.file;
        const response=await fetch(source.url,{signal:controller.signal,cache:'no-store'});
        if(!response.ok||Number(response.headers.get('Content-Length'))>1024*1024)throw new Error('Sticker unavailable');
        return response.blob();
      };
      const [lottie,data]=await Promise.all([import('lottie-web/build/player/lottie_light_canvas.js'),
        read().then(blob=>{
          if(blob.size>1024*1024)throw new Error('Sticker unavailable');
          return stickerAnimation(blob);
        })]);
      if(controller.signal.aborted||!stage.current)return;
      const animation=lottie.default.loadAnimation({container:stage.current,renderer:'canvas',loop:true,autoplay:true,animationData:data});
      dispose=()=>animation.destroy();
      animation.addEventListener('data_failed',()=>setFailed(true));
    }
    void load().catch(()=>{if(!controller.signal.aborted)setFailed(true);});
    return ()=>{controller.abort();dispose?.();};
  },[source]);
  if(failed)return <div className="media-unavailable">
    {thumb&&<img src={thumb} alt={label} onError={e=>e.currentTarget.hidden=true}/>}
    <p>{t('Файл недоступен или формат не воспроизводится.','File unavailable or format unsupported.')}</p>
  </div>;
  if(source.format==='tgs')return <div className="media-view-animation" ref={stage} role="img" aria-label={label}/>;
  if(!url)return null;
  if(mime.startsWith('audio/'))return <audio src={url} aria-label={label} controls preload="metadata" onError={()=>setFailed(true)}/>;
  if(mime.startsWith('video/'))return <video src={url} aria-label={label} poster={thumb||undefined} muted={item.kind==='gif'}
    loop={item.kind==='gif'} autoPlay={item.kind==='gif'} controls playsInline preload="metadata" onError={()=>setFailed(true)}/>;
  return <img src={url} alt={label} onError={()=>setFailed(true)}/>;
}

function mediaLabels(t:T):Record<AttachmentKind,string>{
  return {photo:t('Фото','Photos'),sticker:t('Стикеры','Stickers'),gif:'GIF',voice:t('Голосовые','Voice notes'),
    round:t('Кружочки','Video notes'),video:t('Видео','Videos'),audio:t('Аудио','Audio')};
}
function fileSize(bytes:number,lang:Language) {
  const units=lang==='ru'?['Б','КБ','МБ','ГБ','ТБ']:['B','KB','MB','GB','TB'];
  const power=Math.min(units.length-1,Math.floor(Math.log(Math.max(1,bytes))/Math.log(1024)));
  return new Intl.NumberFormat(lang,{maximumFractionDigits:power?1:0}).format(bytes/1024**power)+' '+units[power];
}

function MediaTile({item,title,caption,onOpen}:{item:AttachmentRank;title:string;caption:string;onOpen:()=>void}) {
  const quiet=window.matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.effects!=='full';
  const isImage=attachmentMime[item.source.format].startsWith('image/')&&(item.source.format!=='gif'||!quiet);
  const source=item.thumbnail&&attachmentMime[item.thumbnail.format].startsWith('image/')?item.thumbnail:isImage?item.source:undefined;
  const url=useAttachmentUrl(source);
  const Icon=item.kind==='sticker'?Sticker:item.kind==='voice'||item.kind==='audio'?Mic:item.kind==='photo'?Image:Film;
  return <button type="button" className={'media-tile media-tile-'+item.kind} onClick={onOpen} aria-label={title+' · '+caption}>
    <span className="media-rank-frame"><Icon size={28} aria-hidden="true"/>
      {url&&<img src={url} alt="" loading="lazy" decoding="async" onError={e=>e.currentTarget.hidden=true}/>}
      <span className="media-tile-open"><Play size={14} fill="currentColor"/></span>
    </span>
    <span className="media-tile-title">{item.emoji&&<span aria-hidden="true">{item.emoji} </span>}{title}</span>
    <span className="media-rank-caption">{caption}</span>
  </button>;
}

export function AttachmentRanks({stats,lang,timedOnly=false,onFolder}:{stats:Stats;lang:Language;timedOnly?:boolean;onFolder?:()=>void}) {
  const t=translator(lang), labels=mediaLabels(t);
  const [kind,setKind]=useState<AttachmentKind|'all'>('all');
  const [direction,setDirection]=useState<'all'|'sent'|'received'>('all');
  const [ranking,setRanking]=useState<'frequent'|'rare'>('frequent');
  const [page,setPage]=useState(0);
  const [viewer,setViewer]=useState<{items:AttachmentRank[];index:number;title?:string}|null>(null);
  const pageSize=24;
  const available=useMemo(()=>attachmentKinds.filter(k=>stats.gallery.some(item=>item.kind===k)),[stats.gallery]);
  const count=(item:AttachmentRank)=>direction==='all'?item.count:item[direction];
  const matching=useMemo(()=>stats.gallery.filter(item=>(kind==='all'||item.kind===kind)&&
    (direction==='all'||item[direction]>0)),[stats.gallery,kind,direction]);
  const selectedKind=kind==='all'||available.includes(kind)?kind:'all';
  const lastPage=Math.max(0,Math.ceil(matching.length/pageSize)-1);
  const currentPage=Math.min(page,lastPage);
  const active=viewer?.items[viewer.index];
  const rankKinds=available.filter(k=>(selectedKind==='all'||selectedKind===k)&&k!=='voice'&&k!=='round');
  const overview=useMemo(()=>attachmentKinds.flatMap(k=>{
    const items=matching.filter(item=>item.kind===k);
    if(!items.length)return [];
    const formats=new Map<string,number>(), dimensions=new Map<string,number>();
    let bytes=0, timed=0, duration=0;
    for(const item of items){
      const {format}=item.source;
      formats.set(format,(formats.get(format)??0)+1);
      if(item.width&&item.height){
        const key=item.width+' × '+item.height;
        dimensions.set(key,(dimensions.get(key)??0)+1);
      }
      if(item.duration!==null){timed++;duration+=item.duration;}
      bytes+=item.bytes;
    }
    return [{kind:k,items,formats:[...formats].sort((a,b)=>b[1]-a[1]),size:bytes,
      resolution:[...dimensions].sort((a,b)=>b[1]-a[1])[0]?.[0], average:timed?duration/timed:null,
      largest:items.reduce((a,b)=>a.bytes>=b.bytes?a:b)}];
  }),[matching]);
  const open=(items:AttachmentRank[],index:number,title?:string)=>setViewer({items,index,title});
  const move=(step:number)=>setViewer(v=>v?{...v,index:Math.min(v.items.length-1,Math.max(0,v.index+step))}:v);
  const numberOf=(n:number)=>number(n,lang);
  const plural=new Intl.PluralRules(lang);
  const occurrences=(n:number)=>numberOf(n)+' '+t(plural.select(n)==='few'?'раза':'раз',n===1?'time':'times');
  return <>
    {!timedOnly&&<section className="stats-card media-rank">
      <div className="media-library-header"><div><h3>{t('Медиатека','Media library')}</h3>
        <p>{t('Файлы из выбранных переписок за этот период.','Files from the selected chats in this period.')}</p></div>
        {onFolder&&<button className="button secondary" onClick={onFolder}>{t('Выбрать папку с медиа','Select media export folder')}</button>}
      </div>
      {available.length?<div className="media-library-filters">
        <label>{t('Тип медиа','Media type')} <select value={selectedKind} onChange={e=>{setKind(e.target.value as typeof kind);setPage(0);}}>
          <option value="all">{t('Все типы','All types')}</option>
          {available.map(k=><option key={k} value={k}>{labels[k]}</option>)}
        </select></label>
        <label>{t('Направление','Direction')} <select value={direction} onChange={e=>{setDirection(e.target.value as typeof direction);setPage(0);}}>
          <option value="all">{t('Все сообщения','All messages')}</option>
          <option value="sent">{t('Я отправил','I sent')}</option>
          <option value="received">{t('Мне прислали','I received')}</option>
        </select></label>
        <label>{t('Топы','Rankings')} <select value={ranking} onChange={e=>setRanking(e.target.value as typeof ranking)}>
          <option value="frequent">{t('Чаще всего','Most frequent')}</option>
          <option value="rare">{t('Реже всего','Least frequent')}</option>
        </select></label>
      </div>:<p>{t('За этот период файлов не найдено. Для просмотра выбери всю папку завершённого JSON-экспорта с медиа.',
        'No files found for this period. Select the full folder of a completed JSON export with media.')}</p>}
    </section>}
    {!timedOnly&&overview.length>0&&<details className="stats-card media-rank media-summary">
      <summary>{t('Сводка по доступным файлам','Available media at a glance')}</summary>
      <div className="media-metrics">{overview.map(summary=><div key={summary.kind}>
        <h4>{labels[summary.kind]}</h4>
        <dl className="data-grid">
          <div><dt>{t('Вложений в сообщениях','Attachments in messages')}</dt><dd>{numberOf(summary.items.reduce((n,item)=>n+count(item),0))}</dd></div>
          <div><dt>{t('Файлов в медиатеке','Files in the library')}</dt><dd>{numberOf(summary.items.length)}</dd></div>
          <div><dt>{t('Файлов присылали повторно','Files shared more than once')}</dt><dd>{numberOf(summary.items.filter(item=>count(item)>1).length)}</dd></div>
          <div><dt>{t('Объём медиатеки','Library size')}</dt><dd>{fileSize(summary.size,lang)}</dd></div>
          <div><dt>{t('Форматы','Formats')}</dt><dd>{summary.formats.map(([ext,n])=>ext.toUpperCase()+' · '+numberOf(n)).join(', ')}</dd></div>
          {summary.resolution&&<div><dt>{t('Самое частое разрешение','Most common dimensions')}</dt><dd>{summary.resolution}</dd></div>}
          {summary.average!==null&&<div><dt>{t('Средняя длительность файлов','Average file duration')}</dt><dd>{seconds(summary.average,t)}</dd></div>}
        </dl>
        <button className="text-link" onClick={()=>open([summary.largest],0,t('Самый большой файл','Largest file'))}>
          {t('Самый большой файл','Largest file')} · {fileSize(summary.largest.bytes,lang)}
        </button>
      </div>)}</div>
    </details>}
    {!timedOnly&&rankKinds.map(k=>{
      const items=matching.filter(item=>item.kind===k&&item.hash)
        .sort((a,b)=>(ranking==='rare'?count(a)-count(b):count(b)-count(a))||b.day.localeCompare(a.day)).slice(0,6);
      return items.length>0&&<section className="stats-card media-rank" key={k}>
        <h3>{labels[k]} · {ranking==='rare'?t('реже всего','least frequent'):t('чаще всего','most frequent')}</h3>
        <div className="media-rank-list">{items.map((item,index)=><MediaTile key={item.key} item={item} title={'#'+(index+1)}
          caption={occurrences(count(item))} onOpen={()=>open(items,index)}/>)}</div>
      </section>;
    })}
    {(['voice','round'] as const).filter(k=>timedOnly||selectedKind==='all'||selectedKind===k).map(k=>{
      const items=(timedOnly?stats.gallery:matching).filter(item=>item.kind===k&&item.duration!==null);
      if(!items.length)return null;
      const longest=items.reduce((a,b)=>a.duration!>=b.duration!?a:b);
      const shortest=items.reduce((a,b)=>a.shortest!<=b.shortest!?a:b);
      return <section className="stats-card media-rank" key={k}>
        <h3>{labels[k]} · {t('рекорды с воспроизведением','playable records')}</h3>
        <div className="media-rank-list media-timed-list">
          <MediaTile item={longest} title={t('Самое длинное','Longest')} caption={seconds(longest.duration,t)}
            onOpen={()=>open([longest],0,t('Самое длинное','Longest'))}/>
          <MediaTile item={shortest} title={t('Самое короткое','Shortest')} caption={seconds(shortest.shortest,t)}
            onOpen={()=>open([shortest],0,t('Самое короткое','Shortest'))}/>
        </div>
      </section>;
    })}
    {!timedOnly&&matching.length>0&&<section className="stats-card media-rank">
      <h3>{t('Все доступные файлы','All available files')} · {numberOf(matching.length)}</h3>
      <div className="media-rank-list">{matching.slice(currentPage*pageSize,(currentPage+1)*pageSize).map((item,i)=>
        <MediaTile key={item.key} item={item} title={labels[item.kind]} caption={dayLabel(item.day,lang)}
          onOpen={()=>open(matching,currentPage*pageSize+i)}/>)}</div>
      {lastPage>0&&<div className="media-navigation">
        <button className="button secondary" disabled={currentPage===0} onClick={()=>setPage(currentPage-1)} aria-label={t('Предыдущая страница','Previous page')}><ChevronLeft size={17}/></button>
        <span>{currentPage+1} / {lastPage+1}</span>
        <button className="button secondary" disabled={currentPage===lastPage} onClick={()=>setPage(currentPage+1)} aria-label={t('Следующая страница','Next page')}><ChevronRight size={17}/></button>
      </div>}
    </section>}
    {active&&viewer&&<Modal wide title={viewer.title??labels[active.kind]} t={t} onClose={()=>setViewer(null)}>
      <div className="media-view"><AttachmentPreview key={active.key} item={active} label={viewer.title??labels[active.kind]} t={t}/></div>
      <div className="media-navigation">
        <button className="button secondary" disabled={viewer.index===0} onClick={()=>move(-1)} aria-label={t('Предыдущий файл','Previous file')}><ChevronLeft size={17}/></button>
        <span>{viewer.index+1} / {viewer.items.length} · {dayLabel(active.day,lang)}{active.chat&&' · '+active.chat}</span>
        <button className="button secondary" disabled={viewer.index===viewer.items.length-1} onClick={()=>move(1)} aria-label={t('Следующий файл','Next file')}><ChevronRight size={17}/></button>
      </div>
      <p className="media-file-meta">{active.source.format.toUpperCase()} · {fileSize(active.bytes,lang)}
        {active.width&&active.height?' · '+active.width+' × '+active.height:''}
        {active.duration!==null?' · '+seconds(active.duration,t):''}</p>
    </Modal>}
  </>;
}
