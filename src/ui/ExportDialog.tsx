import { useEffect, useMemo, useState } from 'react';
import { Download, FolderOpen, Share2 } from 'lucide-react';
import { Modal } from './kit.tsx';
import { cardContent, dimensions, save, exportCsv, exportJson, makeCard } from './export.ts';
import type { CardOptions, Ratio } from './export.ts';
import type { Stats } from '../data/model.ts';
import type { Prefs } from './prefs.ts';
import type { Story } from './storyData.ts';
import { translator } from './locale.ts';

export default function ExportDialog({story,stats,prefs,isShare,demo,onClose}:{story:Story;stats:Stats;prefs:Prefs;
  isShare:boolean;demo:boolean;onClose:()=>void}) {
  const t=translator(prefs.lang);
  const [opts,setOpts]=useState<CardOptions>({ratio:'9:16',owner:!prefs.privateCards,people:!prefs.privateCards,chats:!prefs.privateCards,details:true,explicit:false,hiddenMetrics:[]});
  const [blob,setBlob]=useState<Blob|null>(null),[error,setError]=useState(false),[audio,setAudio]=useState('');
  const [preview,setPreview]=useState('');
  const period=stats.query.start.slice(0,4)===stats.query.end.slice(0,4)?stats.query.start.slice(0,4):stats.query.start.slice(0,4)+'–'+stats.query.end.slice(0,4);
  const content=useMemo(()=>cardContent(story,opts,prefs.lang,translator(prefs.lang)),[story,opts,prefs.lang]);
  useEffect(()=>{
    let cancelled=false,url='';
    setBlob(null);setPreview('');setError(false);
    makeCard(story,opts,prefs.lang,translator(prefs.lang),period,demo).then(result=>{
      if(cancelled)return;
      url=URL.createObjectURL(result);setBlob(result);setPreview(url);
    }).catch(()=>{if(!cancelled)setError(true);});
    return ()=>{cancelled=true;if(url)URL.revokeObjectURL(url);};
  },[story,opts,prefs.lang,period,demo]);
  const native=window.wrappedNative, name='wrapped-'+period+'.png';
  const [saved,setSaved]=useState(false);
  async function saveResult(action:()=>Promise<boolean>) {
    try {
      if(await action()){setSaved(true);setAudio(t('Результат сохранён','Your result was saved'));}
    }catch{setAudio(t('Не удалось сохранить файл. Выбери другую папку.','Unable to save. Choose a different folder.'));}
  }
  async function share() {
    if(!blob)return;
    if(native){await saveResult(()=>save(blob,name,'png'));return;}
    const file=new File([blob],name,{type:'image/png'});
    if(navigator.canShare?.({files:[file]})&&navigator.share){
      try {await navigator.share({files:[file],title:content.title});return;}
      catch(e){if(e instanceof DOMException&&e.name==='AbortError')return;}
    }
    await save(blob,name,'png');setAudio(t('Карточка скачана. Её можно прикрепить в мессенджере.','Card downloaded. You can attach it in your messenger.'));
  }
  const flags:[keyof Omit<CardOptions,'ratio'|'hiddenMetrics'>,string][]=[
    ['owner',t('Показывать моё имя','Show my name')],['people',t('Показывать имена собеседников','Show contact names')],
    ['chats',t('Показывать названия чатов','Show chat names')],['details',t('Показывать показатели этой истории','Include this story’s metrics')],
    ['explicit',t('Разрешить нецензурную лексику','Allow explicit vocabulary')],
  ];
  return <Modal title={isShare?t('Поделиться итогами','Share recap'):t('Сохранить карточку','Save a card')} t={t} onClose={onClose} wide>
    <div className="export-grid">
      <div className="card-preview">{preview?<img src={preview} alt={content.title}/>:<span>{error?t('Не удалось создать PNG','Could not create PNG'):t('Готовим PNG…','Preparing PNG…')}</span>}</div>
      <div className="export-config">
        <fieldset><legend>{t('Формат PNG','PNG format')}</legend><div className="segmented">{(Object.keys(dimensions) as Ratio[]).map(r=><button key={r} className={r===opts.ratio?'is-active':''} aria-pressed={r===opts.ratio} onClick={()=>setOpts({...opts,ratio:r})}>{r}</button>)}</div></fieldset>
        <fieldset><legend>{t('Что видно на карточке','Visible on the card')}</legend>{flags.map(([key,label])=><label className="check" key={key}><input type="checkbox" checked={opts[key]} onChange={e=>setOpts({...opts,[key]:e.target.checked})}/>{label}</label>)}</fieldset>
        {opts.details&&(content.lines.length>0||opts.hiddenMetrics.length>0)&&<details className="sub-options"><summary>{t('Отдельные показатели','Individual metrics')}</summary>
          {[...new Set((story.facts??story.chart??[]).slice(0,5).map(([key])=>key))].map(key=><label className="check" key={key}>
            <input type="checkbox" checked={!opts.hiddenMetrics.includes(key)} onChange={e=>setOpts({...opts,
              hiddenMetrics:e.target.checked?opts.hiddenMetrics.filter(v=>v!==key):[...opts.hiddenMetrics,key]})}/>{key}</label>)}
        </details>}
        <div className="buttons"><button className="button primary" disabled={!blob} onClick={()=>{if(blob)void saveResult(()=>save(blob,name,'png'));}}><Download size={17}/>{native?t('Сохранить PNG','Save PNG'):t('Скачать PNG','Download PNG')}</button>
        {!native&&<button className="button secondary" disabled={!blob} onClick={()=>void share()}><Share2 size={17}/>{t('Поделиться','Share')}</button>}
        {native&&saved&&<button className="button secondary" onClick={()=>void native.showSavedFolder()}><FolderOpen size={16}/>{t('Открыть папку','Open folder')}</button>}</div>
        <output className="muted" aria-live="polite">{audio}</output>
      </div>
    </div>
    <div className="data-export"><p>{t('В выгрузке статистики удалены имена, ID и текст. В ней остаются даты и агрегаты.','Statistics exports omit names, IDs and text. Dates and aggregates remain.')}</p>
      <div className="buttons"><button className="button secondary" onClick={()=>void saveResult(()=>exportJson(stats,demo))}>JSON</button>
      <button className="button secondary" onClick={()=>void saveResult(()=>exportCsv(stats,demo))}>CSV</button></div></div>
  </Modal>;
}
