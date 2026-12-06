import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowLeft, CircleHelp, LockKeyhole, Settings2, Sparkles } from 'lucide-react';
import { defaultQuery } from './data/analyze.ts';
import { archiveBounds, clock, localDay, yearsInZone } from './data/time.ts';
import type { Catalog, Progress, Query, Stats } from './data/model.ts';
import { folderMedia, selectFolderFiles } from './data/fileSelection.ts';
import type { FolderMedia } from './data/media.ts';
import { Titlebar } from './platform/titlebar.tsx';
import { Sidebar } from './ui/Sidebar.tsx';
import type { ImportInput } from './platform/types.ts';
import type { Request, Response } from './data/worker.ts';
import { Landing, Guide } from './ui/Landing.tsx';
import { Brand, Empty, Modal } from './ui/kit.tsx';
import Processing from './ui/Processing.tsx';
import { translator } from './ui/locale.ts';
import { defaultPrefs, loadPrefs, prefKey, savePrefs } from './ui/prefs.ts';
import { createStories } from './ui/storyData.ts';
import type { Story } from './ui/storyData.ts';

const AnalysisForm=lazy(()=>import('./ui/AnalysisForm.tsx'));
const Dashboard=lazy(()=>import('./ui/Dashboard.tsx'));
const Player=lazy(()=>import('./ui/StoryPlayer.tsx'));
const ExportDialog=lazy(()=>import('./ui/ExportDialog.tsx'));
const Settings=lazy(()=>import('./ui/Settings.tsx'));
type Work = Request extends infer R ? R extends Request ? Omit<R,'id'> : never : never;
type View='home'|'import'|'form'|'analysis'|'stories'|'stats';
type Overlay='guide'|'settings'|'reset'|'text'|null;
type CompareJob={second:Query; first?:Stats};

export default function App() {
  const [prefs,setPrefs]=useState(loadPrefs), [view,setView]=useState<View>('home'), [overlay,setOverlay]=useState<Overlay>(null);
  const [year,setYear]=useState(new Date().getFullYear()),[catalog,setCatalog]=useState<Catalog|null>(null);
  const [query,setQuery]=useState(()=>defaultQuery(year));
  const [stats,setStats]=useState<Stats|null>(null),[aggregate,setAggregate]=useState<Stats|null>(null),[demo,setDemo]=useState(false);
  const [comparison,setComparison]=useState<[Stats,Stats]|null>(null),[story,setStory]=useState(0);
  const [progress,setProgress]=useState<Progress>({phase:'read'}),[error,setError]=useState<{code:string;file?:string}|null>(null);
  const [text,setText]=useState<string|null>(null),[card,setCard]=useState<{story:Story;share:boolean}|null>(null);
  const [section,setSection]=useState('summary'), [collapsed,setCollapsed]=useState(false);
  const positions=useRef(new Map<string,number>()), appendPending=useRef(false), desktopAction=useRef<(files:ImportInput[])=>void>(()=>{}),picker=useRef<HTMLInputElement>(null),folderPicker=useRef<HTMLInputElement>(null);
  const worker=useRef<Worker|null>(null), running=useRef(false), id=useRef(0), target=useRef<'stats'|'stories'>('stories');
  const mediaTokens=useRef<string[]>([]);
  const comp=useRef<CompareJob|null>(null), disposition=useRef<'demo'|'form'>('form'), importedQuery=useRef(query);
  const t=translator(prefs.lang);

  useEffect(()=>()=>{worker.current?.terminate();},[]);
  const native=window.wrappedNative;
  useEffect(()=>native?.onDrop(files=>desktopAction.current(files)),[native]);
  useEffect(()=>{void native?.zoom(prefs.zoom);},[native,prefs.zoom]);
  const actualPrefs=(p:typeof prefs)=>{setPrefs(p);savePrefs(p);};
  useEffect(()=>{
    document.documentElement.lang=prefs.lang;
    document.documentElement.dataset.theme=prefs.theme;
    document.documentElement.dataset.effects=prefs.effects;
  },[prefs.lang,prefs.theme,prefs.effects]);
  useEffect(()=>{window.scrollTo(0,0);},[view]);

  function send(work:Work) {
    if(running.current)return;
    const instance=worker.current??new Worker(new URL('./data/worker.ts',import.meta.url),{type:'module'});
    worker.current=instance;
    running.current=true;
    const seq=++id.current;
    instance.onmessage=(e:MessageEvent<Response>)=>{
      const m=e.data;
      if(m.id!==id.current)return;
      if(m.type==='progress'){setProgress(m.progress);return;}
      running.current=false;
      if(m.type==='catalog'){
        if(work.type==='import'||work.type==='append') {
          mediaTokens.current.push(...work.files.flatMap(file=>'token' in file&&file.media?[file.token]:[]));
        }
        void native?.releaseInputs(mediaTokens.current);
        setCatalog(m.catalog);
        if(work.type==='append'&&stats){
          appendPending.current=false;
          const scope={...stats.query,owner:m.catalog.owner??stats.query.owner};
          setQuery(scope);launch(scope,'stats');return;
        }
        const defaultFocus=m.catalog.owner??'';
        const available=yearsInZone(m.catalog,importedQuery.current.zone);
        const focusYear=available.includes(year)||!available.length?year:available[0];
        const chosen=defaultQuery(focusYear);
        const scope={...importedQuery.current,start:chosen.start,end:chosen.end,owner:defaultFocus};
        setQuery(scope);
        if(disposition.current==='demo'){launch(scope,'stories');return;}
        setView('form');
      }else if(m.type==='result'){
        const job=comp.current;
        if(job){
          if(!job.first){job.first=m.stats;send({type:'analyze',query:job.second});return;}
          setComparison([job.first,m.stats]);comp.current=null;setView('stats');return;
        }
        setStats(m.stats);
        if(!m.stats.query.only)setAggregate(m.stats);
        setStory(positions.current.get(position(m.stats.query))??0);setView(target.current);
      }else if(m.type==='text'){setText(m.text);}
      else if(m.type==='cancelled'){appendPending.current=false;void native?.releaseInputs(mediaTokens.current);setView(stats?'stats':'home');}
      else{
        comp.current=null;
        if(work.type==='import'||work.type==='append'){appendPending.current=false;void native?.releaseInputs(mediaTokens.current);}
        setError({code:m.code,file:m.file});
        if(work.type==='text')setText('');
        else setView((work.type==='analyze'||work.type==='append')&&stats?'stats':work.type==='analyze'?'form':'home');
      }
    };
    instance.onerror=(event)=>{
      event.preventDefault();
      mediaTokens.current=[];void native?.releaseInputs();
      worker.current?.terminate();worker.current=null;running.current=false;comp.current=null;
      setCatalog(null);setStats(null);setAggregate(null);setError({code:'unexpected'});setView('home');
    };
    instance.postMessage({...work,id:seq});
  }
  function launch(q:Query,dest:'stats'|'stories') {
    target.current=dest;
    setProgress({phase:'activity'});
    setOverlay(null);setComparison(null);setView('analysis');
    send({type:'analyze',query:q});
  }
  const position=(q:Query)=>[q.start,q.end,q.only,q.zone].join('|');
  function reset(all=false,releasing=true) {
    mediaTokens.current=[];
    if(releasing)void native?.releaseInputs();
    appendPending.current=false;positions.current.clear();setSection('summary');
    id.current++;worker.current?.terminate();worker.current=null;running.current=false;comp.current=null;
    setCatalog(null);setStats(null);setAggregate(null);setComparison(null);setDemo(false);setText(null);setStory(0);setCard(null);
    setError(null);setOverlay(null);setQuery(defaultQuery(year));setView('home');
    if(all){setPrefs(defaultPrefs);try{localStorage.removeItem(prefKey);}catch{}}
  }
  function start(files?:ImportInput[],media?:FolderMedia) {
    if(running.current)return;
    if(files&&!files.length){setError({code:'noFile'});return;}
    reset(false,false);
    importedQuery.current=defaultQuery(year);
    const isDemo=!files;
    disposition.current=isDemo?'demo':'form';
    setDemo(isDemo);setView('import');setProgress({phase:'read',fraction:0});
    send(files?{type:'import',files,media}:{type:'demo',year});
  }
  function append(files:ImportInput[],media?:FolderMedia) {
    if(!stats||demo||running.current)return;
    if(!files.length){setError({code:'noFile'});return;}
    setError(null);appendPending.current=true;setProgress({phase:'read',fraction:0});setView('import');
    send({type:'append',files,media,owner:stats.query.owner});
  }
  async function pickNative(mode:'file'|'folder',update=false) {
    if(!native||running.current)return;
    try{
      const files=await native.pick(mode);
      if(files===null)return;
      if(update)append(files);
      else start(files);
    }catch{setError({code:'unexpected'});}
  }
  desktopAction.current=files=>{
    if(stats&&!demo&&(view==='stats'||view==='form'))append(files);
    else if(view==='home')start(files);
    else if(!running.current)void native?.releaseInputs(mediaTokens.current);
  };
  function chooseUpdate(folder:boolean) {
    if(native)void pickNative(folder?'folder':'file',true);
    else (folder?folderPicker:picker).current?.click();
  }
  function allTime() {
    if(!catalog||!stats)return;
    const bounds=archiveBounds(catalog,stats.query.zone);
    if(!bounds.start)return;
    setSection('summary');
    launch({...stats.query,...bounds},'stats');
  }
  function quickYear(y:number) {
    if(!stats)return;
    const q=defaultQuery(y);
    launch({...stats.query,start:q.start,end:q.end},'stats');
  }
  function duo(key:string) {
    if(!stats)return;
    launch({...stats.query,only:key},'stories');
  }
  function compareRanges(a:[string,string],b:[string,string]) {
    if(!stats||running.current||[a,b].some(([start,end])=>!start||!end||start>end))return;
    const base=stats.query;
    comp.current={second:{...base,start:b[0],end:b[1]}};
    setSection('compare');setView('analysis');setProgress({phase:'activity'});
    send({type:'analyze',query:{...base,start:a[0],end:a[1]}});
  }
  function compare(a:number,b:number,same:boolean) {
    if(!stats||running.current)return;
    const base=stats.query;
    const today=clock(base.zone)(Date.now()).slice(0,10);
    const available=catalog?archiveBounds(catalog,base.zone).end:'';
    const cutoff=available&&available<today?available:today;
    const y=Number(cutoff.slice(0,4)),month=Number(cutoff.slice(5,7)),day=Number(cutoff.slice(8));
    const make=(v:number)=>{
      let end=v+'-12-31';
      if(same&&(a===y||b===y)){
        const validDate=Math.min(day,new Date(Date.UTC(v,month,0)).getUTCDate());
        end=v+cutoff.slice(4,8)+String(validDate).padStart(2,'0');
      }
      return {...base,start:v+'-01-01',end};
    };
    comp.current={second:make(b)};
    setView('analysis');setProgress({phase:'activity'});
    send({type:'analyze',query:make(a)});
  }
  const opts=()=>{setOverlay(null);setCard(null);if(stats)setQuery(stats.query);setView('form');};
  const today=stats?clock(stats.query.zone)(Date.now()).slice(0,10):localDay(new Date());
  const interim=!!stats&&((stats.query.start<=today&&stats.query.end>today)||
    (!!stats.observedEnd&&stats.observedEnd>=stats.query.start&&stats.observedEnd<stats.query.end));
  const statsYears=stats&&catalog?yearsInZone(catalog,stats.query.zone):[year];
  const roles:Record<string,string>={
    account:t('В экспортах указаны разные аккаунты. Текущие данные сохранены. Файлы другого аккаунта можно открыть в новом сеансе.','Exports identify different accounts. Existing data was preserved. Open the other account in a new session.'),
    html:t('Это HTML-экспорт. В Telegram Desktop снова открой меню экспорта и выбери машиночитаемый JSON.','This is an HTML export. In Telegram Desktop, export again using machine-readable JSON.'),
    noFile:t('В выбранной папке не найден файл экспорта Telegram.','No Telegram export file was found in the selected folder.'),
    empty:t('Файл пуст. Выбери JSON из папки экспорта.','This file is empty. Choose a JSON file from the export folder.'),
    invalid:t('JSON повреждён или сохранён в другом формате. Попробуй заново экспортировать историю в JSON.','This JSON is damaged or in a different format. Try exporting your history again as JSON.'),
    unsupported:t('В файле нет списка чатов или сообщений Telegram Desktop.','This file contains no Telegram Desktop chat or message list.'),
    unexpected:t('Не удалось обработать данные. Попробуй заново открыть экспорт или выбрать меньше файлов.','Processing failed. Try opening the export again or selecting fewer files.'),
  };
  const viewStories=view==='stories'&&stats;
  const openExport=(payload:Story,share=false)=>setCard({story:payload,share});
  const desktopNav=!!native&&!viewStories;
  return <>
    <Titlebar t={t}/>
    {desktopNav&&<Sidebar t={t} hasStats={!!stats} current={view==='home'?'home':view==='stats'?section:view} collapsed={collapsed}
      toggle={()=>setCollapsed(v=>!v)} select={next=>{
        if(next==='settings'){setOverlay('settings');return;}
        if(next==='home'){setView('home');return;}
        if(!stats)return;
        if(next==='stories'){setStory(positions.current.get(position(stats.query))??0);setView('stories');return;}
        if(next==='all-time'){allTime();return;}
        setSection(next);setView('stats');
      }}/>}
    <div className={desktopNav?'desktop-content'+(collapsed?' collapsed':''):''}>
    {!viewStories&&<header className="site-header"><div className="container header-inner">
      {!native&&<button className="brand-link" aria-label="Telegram Wrapped" onClick={()=>{if(view==='home')window.scrollTo({top:0});else if(!running.current)setView('home');}}><Brand/></button>}
      <nav aria-label={t('Справка и настройки','Help and settings')}>
        <button className="nav-button" onClick={()=>setOverlay('guide')}><CircleHelp size={17}/><span>{t('Как это работает','How it works')}</span></button>
        <button className="nav-button nav-icon" aria-label={t('Настройки','Settings')} onClick={()=>setOverlay('settings')}><Settings2 size={20}/></button>
      </nav>
    </div></header>}
    {error&&<div className="container"><div className="error-banner" role="alert"><AlertCircle size={21}/><span>{error.file&&<b>{error.file} · </b>}{roles[error.code]??roles.unexpected}</span>
      <button className="text-link" onClick={()=>setError(null)}>{t('Закрыть','Dismiss')}</button></div></div>}
    <Suspense fallback={<div className="center-view" role="status">{t('Загрузка…','Loading…')}</div>}>
      {view==='home'&&<Landing year={year} setYear={setYear} onFiles={start} onPick={native?mode=>void pickNative(mode):undefined} onDemo={()=>start()} t={t}/>}
      {(view==='import'||view==='analysis')&&<Processing progress={progress} lang={prefs.lang} cancel={()=>{
        if(appendPending.current){worker.current?.postMessage({type:'cancel',id:id.current});return;}
        reset();
      }}/>}
      {view==='form'&&catalog&&<main className="form-page container"><button className="text-link back" onClick={()=>stats?setView('stats'):reset()}><ArrowLeft size={17}/>{stats?t('К статистике','Back to stats'):t('На главную','Back home')}</button>
        <div className="form-intro"><span className="pill hero-pill"><Sparkles size={14}/>{t('Настройка итогов','Set up your recap')}</span>
          <h1>{t('Твой год, твои правила','Your year, your rules')}</h1>
          <p>{t('Выбери аккаунт, период и переписки для личных итогов.','Choose the account, dates and chats for your recap.')}</p></div>
        <AnalysisForm catalog={catalog} query={query} setQuery={setQuery} prefs={prefs} demo={demo} onSubmit={()=>launch(query,stats?'stats':'stories')}/>
      </main>}
      {viewStories&&<Player stats={stats} prefs={prefs} demo={demo} index={story} setIndex={i=>{setStory(i);positions.current.set(position(stats.query),i);}} interim={interim} hasFuture={interim}
        onExit={()=>setView('stats')} onExport={openExport} onPeriod={opts} onImport={()=>setOverlay('reset')}
        onText={()=>{setText(null);setOverlay('text');send({type:'text',query:stats.query});}}/>}
      {view==='stats'&&stats&&<Dashboard key={stats.query.only||'global'} s={stats} lang={prefs.lang} demo={demo} interim={interim} years={statsYears} tab={section} setTab={setSection} onYear={quickYear} onAllTime={allTime}
        onUpdate={!demo?chooseUpdate:undefined}
        onStory={()=>{setStory(positions.current.get(position(stats.query))??0);setView('stories');}} onFilter={opts} onChat={duo}
        onBack={()=>{if(aggregate){setStats(aggregate);setQuery(aggregate.query);setComparison(null);}else launch({...stats.query,only:''},'stats');}}
        onCompare={compare} onCompareRanges={compareRanges} comparison={comparison}
        onDay={(start,end)=>launch({...stats.query,start,end},'stats')}
        onConfirmGroup={(key,confirm)=>{
          const q=stats.query;
          launch({...q,confirmedGroups:confirm?[...new Set([...q.confirmedGroups,key])]:q.confirmedGroups.filter(k=>k!==key)},'stats');
        }}
        onExport={()=>openExport(createStories(stats,prefs.lang,demo).at(-1)!)}/>}
      {overlay==='guide'&&<Modal t={t} title={t('Как получить JSON из Telegram','How to export Telegram JSON')} onClose={()=>setOverlay(null)}><Guide t={t}/>
        <p className="inline-lock"><LockKeyhole size={17}/>{t('Все вычисления выполняются на устройстве.','All processing happens on your device.')}</p></Modal>}
      {overlay==='settings'&&<Settings prefs={prefs} setPrefs={actualPrefs} stats={stats} demo={demo} onClose={()=>setOverlay(null)} onReset={()=>setOverlay('reset')} onFilters={opts}/>}
      {overlay==='reset'&&<Modal t={t} title={t('Очистить текущий сеанс?','Clear the current session?')} onClose={()=>setOverlay(null)}>
        <p>{t('Из памяти приложения будут удалены загруженные переписки и расчёты. Исходные файлы и скачанные карточки останутся на диске.','Imported chats and results will be cleared from app memory. Source files and downloaded cards will stay on disk.')}</p>
        <div className="buttons"><button className="button danger" onClick={()=>reset(true)}>{t('Очистить данные','Clear data')}</button><button className="button secondary" onClick={()=>setOverlay(null)}>{t('Назад','Back')}</button></div>
      </Modal>}
      {overlay==='text'&&<Modal t={t} title={t('Текст самого длинного сообщения','Longest message text')} onClose={()=>{setOverlay(null);setText(null);}}>
        {text===null?<p role="status">{t('Загружаем из памяти вкладки…','Reading from tab memory…')}</p>:text?<p className="message-text">{text}</p>:<Empty t={t}/>}
      </Modal>}
      {card&&stats&&<ExportDialog story={card.story} stats={stats} prefs={prefs} isShare={card.share} demo={demo} onClose={()=>setCard(null)}/>}
    </Suspense>
    <input type="file" ref={picker} className="sr-only" tabIndex={-1} aria-label={t('Добавить файлы того же аккаунта','Add files from the same account')} accept=".json,.html" multiple
      onChange={e=>{const files=[...e.currentTarget.files??[]];e.currentTarget.value='';if(files.length)append(files);}}/>
    <input type="file" ref={folderPicker} className="sr-only" tabIndex={-1} aria-label={t('Добавить папку того же аккаунта','Add a folder from the same account')} {...{webkitdirectory:''}}
      onChange={e=>{const all=[...e.currentTarget.files??[]],files=selectFolderFiles(all);e.currentTarget.value='';append(files,folderMedia(all,files));}}/>
    </div>
  </>;
}
