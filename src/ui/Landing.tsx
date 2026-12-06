import { useRef, useState } from 'react';
import { ArrowDown, ArrowRight, BookOpen, ChevronDown, FileJson2, Fingerprint, FolderOpen, LockKeyhole, Play, Sparkles, Upload, Zap } from 'lucide-react';
import { folderMedia, selectFolderFiles } from '../data/fileSelection.ts';
import type { FolderMedia } from '../data/media.ts';
import type { ImportInput } from '../platform/types.ts';
import { Brand, External } from './kit.tsx';
import type { T } from './locale.ts';

export function Guide({t}:{t:T}) {
  return <ol className="guide-list">
    <li>{t('Откройте Telegram Desktop на компьютере.','Open Telegram Desktop on a computer.')}</li>
    <li>{t('Перейдите в «Настройки» → «Продвинутые настройки» → «Экспорт данных из Telegram». Для одного чата откройте его меню и выберите «Экспорт истории чата».','Go to Settings → Advanced → Export Telegram Data. For one chat, open its menu and select Export chat history.')}</li>
    <li>{t('Выберите машиночитаемый JSON и нужные чаты. Включите фото, видео, GIF, стикеры и голосовые для медиатеки.',
      'Choose machine-readable JSON and the chats to include. Enable photos, videos, GIFs, stickers and voice messages for the media library.')}</li>
    <li>{t('Дождитесь завершения экспорта и выберите целую папку. Для текстовой статистики достаточно result.json.',
      'Wait until the export is complete, then select the whole folder. For text statistics, result.json is enough.')}</li>
  </ol>;
}
export function Landing({year,setYear,onFiles,onPick,onDemo,t}:{year:number;setYear:(n:number)=>void;onFiles:(files:ImportInput[],media?:FolderMedia)=>void;onPick?:(mode:'file'|'folder')=>void;onDemo:()=>void;t:T}) {
  const input=useRef<HTMLInputElement>(null), folder=useRef<HTMLInputElement>(null);
  const supportsFolder='webkitdirectory' in document.createElement('input');
  const [drag,setDrag]=useState(false);
  const recent=new Date().getFullYear();
  const pick=()=>onPick?onPick('file'):input.current?.click();
  return <>
    <main className="landing container">
      <section className="hero">
        <div className="hero-art" aria-hidden="true"/>
        <div className="hero-content">
          <span className="pill hero-pill"><Sparkles size={14}/>{t('Персональные итоги','Your personal recap')} <span>·</span> {year}</span>
          <h1>{t('Твой год','Your year')}<br/><em>{t('в Telegram','on Telegram')}</em></h1>
          <p>{t('Люди, разговоры и маленькие рекорды, из которых сложился твой год. Узнай, каким он был в переписках.','The people, conversations and small milestones that made up your year. See it through the chats you shared.')}</p>
          <div className="hero-actions">
            <button type="button" className="button primary" onClick={pick}><Upload size={19}/>{t('Загрузить экспорт','Import your export')}</button>
            <label className="year-select"><span className="sr-only">{t('Год анализа','Analysis year')}</span>
              <select value={year} onChange={e=>setYear(+e.target.value)}>
                {Array.from({length:Math.max(recent-2013+1,1)},(_,i)=>recent-i).map(y=><option key={y}>{y}</option>)}
              </select><ChevronDown size={16}/></label>
          </div>
          <span className="hero-note"><LockKeyhole size={13}/>{onPick?t('Приватно, на твоём компьютере','Private, on your computer'):t('Приватно, прямо в браузере','Private, right in your browser')}</span>
        </div>
      </section>

      <section className="launch-grid" id="import">
        <div className={'import-panel '+(drag?'drag-active':'')} onDragOver={e=>{e.preventDefault();setDrag(true);}}
          onDragLeave={e=>{if(!(e.relatedTarget instanceof Node)||!e.currentTarget.contains(e.relatedTarget))setDrag(false);}} onDrop={e=>{
            e.preventDefault();setDrag(false);const files=[...e.dataTransfer.files];if(files.length)onFiles(selectFolderFiles(files).length?selectFolderFiles(files):files);
          }}>
          <div className="panel-icon"><FileJson2 size={25}/></div>
          <div className="launch-heading"><h2>{t('Добавь свои переписки','Add your chats')}</h2>
          <p>{t('Перетащи сюда один или несколько JSON-файлов.','Drop one or more JSON files here.')}</p></div>
          <div className="panel-actions"><button type="button" className="button secondary" onClick={pick}>{t('Выбрать файлы','Choose files')}<ArrowDown size={17}/></button>
          {(supportsFolder||onPick)&&<button type="button" className="button secondary folder-button" onClick={()=>onPick?onPick('folder'):folder.current?.click()}><FolderOpen size={16}/>{t('Выбрать папку','Choose folder')}</button>}</div>
          <input type="file" ref={folder} className="sr-only" tabIndex={-1} aria-label={t('Папка экспорта','Export folder')}
            {...{webkitdirectory:''}} onChange={e=>{const all=[...e.currentTarget.files??[]],files=selectFolderFiles(all);e.currentTarget.value='';onFiles(files,folderMedia(all,files));}}/>
          <input ref={input} type="file" className="sr-only" tabIndex={-1} aria-label={t('Файлы экспорта','Export files')}
            accept=".json,application/json" multiple onChange={e=>{const files=[...e.currentTarget.files??[]];e.currentTarget.value='';if(files.length)onFiles(selectFolderFiles(files).length?selectFolderFiles(files):files);}}/>
        </div>
        <div className="demo-panel">
          <div className="demo-watermark" aria-hidden="true"><Sparkles size={91} strokeWidth={1}/></div>
          <span className="pill demo-label"><span className="tiny-dot"/>{t('Демо','Demo')}</span>
          <h2>{t('Загляни в чужой год','Step into a sample year')}</h2>
          <p>{t('Пример историй на вымышленных переписках.','A set of stories based on fictional chats.')}</p>
          <button className="text-link" onClick={onDemo}><Play size={15} fill="currentColor"/>{t('Смотреть демо','Play demo')}<ArrowRight size={16}/></button>
        </div>
      </section>

      <section className="privacy-strip" id="privacy">
        <div><Fingerprint size={21}/><span><b>{t('Только на твоём устройстве','On your device')}</b><small>{t('Файлы остаются на устройстве.','Files stay on your device.')}</small></span></div>
        <div><Zap size={21}/><span><b>{t('Без входа в аккаунт','No sign-in')}</b><small>{t('Достаточно экспорта Telegram Desktop.','A Telegram Desktop export is all you need.')}</small></span></div>
        <div><BookOpen size={21}/><span><b>{t('Понятные расчёты','Transparent metrics')}</b><small>{t('Методика доступна в статистике.','Calculation rules are in your stats.')}</small></span></div>
      </section>
      <details className="guide" id="guide"><summary><BookOpen size={18}/>{t('Как получить JSON из Telegram','How to export Telegram JSON')}<ChevronDown size={19}/></summary><Guide t={t}/></details>
    </main>
    <footer className="footer container"><Brand small/><span>{t('Независимый проект, не связанный с Telegram или Spotify.','Independent project, unaffiliated with Telegram or Spotify.')}</span>
      <External href="https://core.telegram.org/import-export">{t('Формат экспорта','Export schema')}</External></footer>
  </>;
}
