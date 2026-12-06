import { useMemo, useState } from 'react';
import { ArrowRight, CalendarDays, Search, SlidersHorizontal, UserRound } from 'lucide-react';
import { scopes } from '../data/model.ts';
import type { Catalog, Kind, Query } from '../data/model.ts';
import { defaultQuery } from '../data/analyze.ts';
import { archiveBounds, yearsInZone } from '../data/time.ts';
import { kindName, scopeName, number, translator } from './locale.ts';
import type { Prefs } from './prefs.ts';

export function ChatPicker({catalog,query,setQuery,prefs}:{catalog:Catalog;query:Query;setQuery:(q:Query)=>void;prefs:Prefs}) {
  const [search,setSearch]=useState(''),[page,setPage]=useState(0);
  const t=translator(prefs.lang), pageSize=80;
  const rows=useMemo(()=>catalog.chats.filter(c=>(c.name+' '+kindName(c.kind,t)).toLowerCase().includes(search.trim().toLowerCase())),[catalog,search,prefs.lang]);
  const excluded=new Set(query.excludedChats);
  const index=Math.min(page,Math.max(0,Math.ceil(rows.length/pageSize)-1));
  return <div className="chat-picker">
    <label className="search"><Search size={16}/><input aria-label={t('Поиск чатов','Search chats')} placeholder={t('Найти чат','Find a chat')} value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}}/></label>
    <div className="chat-checks">{rows.slice(index*pageSize,(index+1)*pageSize).map(c=><label className="check" key={c.key}>
      <input type="checkbox" checked={!excluded.has(c.key)} onChange={e=>{if(e.target.checked)excluded.delete(c.key);else excluded.add(c.key);setQuery({...query,excludedChats:[...excluded]});}}/>
      <span>{c.name||kindName(c.kind,t)}</span><small>{scopeName(c.scope,t)}{c.left?' · '+scopeName('left',t):''}</small></label>)}</div>
    {!rows.length&&<p className="muted">{t('Чаты не найдены','No matching chats')}</p>}
    {rows.length>pageSize&&<div className="buttons"><button type="button" className="button secondary" disabled={index===0} onClick={()=>setPage(index-1)}>←</button>
    <span>{index+1} / {Math.ceil(rows.length/pageSize)}</span><button type="button" className="button secondary" disabled={(index+1)*pageSize>=rows.length} onClick={()=>setPage(index+1)}>→</button></div>}
  </div>;
}

export default function AnalysisForm({catalog,query,setQuery,prefs,demo,onSubmit}:{catalog:Catalog;query:Query;setQuery:(q:Query)=>void;prefs:Prefs;demo:boolean;onSubmit:()=>void}) {
  const t=translator(prefs.lang), [search,setSearch]=useState('');
  const year=Number(query.start.slice(0,4));
  const years=yearsInZone(catalog,query.zone), options=[...new Set([year,...years])].filter(Boolean).sort((a,b)=>b-a);
  const bounds=archiveBounds(catalog,query.zone);
  const whole=!!bounds.start&&query.start===bounds.start&&query.end===bounds.end;
  const fullYear=query.start===year+'-01-01'&&query.end===year+'-12-31';
  const preset=query.excludedChats.length||query.excludedScopes.length&&query.excludedScopes.join(',')!=='left'?'custom':
    query.ownerOnly&&!query.excludedKinds.length&&!query.excludedScopes.length?'mine':
    !query.ownerOnly&&!query.excludedKinds.length&&!query.excludedScopes.length?'all':
    !query.ownerOnly&&query.excludedKinds.join(',')==='channel,bot,saved,other'?'groups':
    !query.ownerOnly&&query.excludedKinds.join(',')==='channel,bot,saved,other,group'?'personal':'custom';
  const actualOptions=Intl.supportedValuesOf('timeZone');
  const zones=[...new Set(['UTC',Intl.DateTimeFormat().resolvedOptions().timeZone,'Europe/Moscow',query.zone,...actualOptions])];
  const people=useMemo(()=>catalog.participants.filter(p=>p.id.startsWith('user')&&
    (p.id+' '+p.name.toLowerCase()).includes(search.trim().toLowerCase())).slice(0,250),[catalog,search]);
  const selectedOutside=!people.some(p=>p.id===query.owner);
  const valid=!!query.start&&!!query.end&&query.start<=query.end&&year>=1900&&Number(query.end.slice(0,4))<=2100
    && Number.isFinite(query.pauseHours)&&query.pauseHours>=1&&query.pauseHours<=168;
  const allow=!catalog.quality.records||!!query.owner;
  return <form className="analysis-form" onSubmit={e=>{e.preventDefault();if(allow&&valid)onSubmit();}}>
    <div className="form-summary"><span><CalendarDays size={17}/>{number(catalog.quality.files,prefs.lang)} {t('файл(а)','file(s)')} · {number(catalog.quality.records,prefs.lang)} {t('записей','records')}</span>
      {demo&&<span className="pill demo-label">{t('Демонстрационные данные','Demo data')}</span>}</div>
    <div className="form-grid">
      <label>{t('Год','Year')}<select aria-label={t('Год','Year')} value={whole?'all':fullYear?year:'custom'} onChange={e=>{
        if(e.target.value==='all'){setQuery({...query,...bounds});return;}
        if(e.target.value==='custom')return;
        const q=defaultQuery(+e.target.value);setQuery({...query,start:q.start,end:q.end});}}>
        {options.map(y=><option key={y}>{y}</option>)}{bounds.start&&<option value="all">{t('Всё время','All time')}</option>}
        {!fullYear&&!whole&&<option value="custom">{t('Свой период','Custom period')}</option>}</select></label>
      <label>{t('Часовой пояс','Time zone')}<select aria-label={t('Часовой пояс','Time zone')} value={query.zone} onChange={e=>setQuery({...query,zone:e.target.value})}>{zones.map(z=><option key={z}>{z}</option>)}</select></label>
      <label>{t('Начало периода','Period start')}<input type="date" min="1900-01-01" max="2100-12-31" required value={query.start} onChange={e=>setQuery({...query,start:e.target.value})}/></label>
      <label>{t('Конец периода','Period end')}<input type="date" min="1900-01-01" max="2100-12-31" required value={query.end} onChange={e=>setQuery({...query,end:e.target.value})}/></label>
    </div>
    <fieldset><legend><UserRound size={16}/>{t('Твой аккаунт','Your account')}</legend>
      <p className="muted">{catalog.owner?t('ID найден в профиле экспорта.','Your ID was found in the export profile.'):t('Выбери себя по имени и ID. Имена могут совпадать.','Select yourself using your name and ID. Names can be shared.')}</p>
      {catalog.participants.length>14&&<label className="search"><Search size={16}/><input placeholder={t('Найти участника','Find a participant')} value={search} onChange={e=>setSearch(e.target.value)}/></label>}
      <select aria-label={t('Твой аккаунт','Your account')} required={!!catalog.quality.records} value={query.owner} onChange={e=>setQuery({...query,owner:e.target.value})}>
        <option value="">{t('Выбрать участника…','Select a participant…')}</option>
        {selectedOutside&&query.owner&&<option value={query.owner}>{query.owner}</option>}
        {people.map(p=><option value={p.id} key={p.id}>{p.name} · {p.id}</option>)}
      </select>
      {!people.length&&!!catalog.quality.records&&!query.owner&&<p className="notice">{t('Участники с ID не найдены. Для расчёта нужен экспорт с ID профиля или отправителей.','No participant IDs found. Analysis needs a profile ID or sender IDs in the export.')}</p>}
      {catalog.participants.length>250&&<small className="muted">{t('Поиск уточняет первые 250 результатов.','Use search to narrow the first 250 results.')}</small>}
    </fieldset>
    <details className="sub-options"><summary><SlidersHorizontal size={17}/>{t('Фильтры переписок','Chat filters')}</summary>
      <label className="form-select">{t('Набор переписок','Chat preset')}<select aria-label={t('Набор переписок','Chat preset')} value={preset} onChange={e=>{
        const pick=e.target.value, basic=defaultQuery(year);
        if(pick==='custom')return;
        setQuery({...query,excludedChats:[],ownerOnly:pick==='mine',
          excludedKinds:pick==='groups'?basic.excludedKinds:pick==='personal'?[...basic.excludedKinds,'group']:[],
          excludedScopes:pick==='groups'||pick==='personal'?['left']:[]});
      }}>
        <option value="personal">{t('Личное общение','Direct chats')}</option>
        <option value="groups">{t('Личное общение и группы','Direct chats and groups')}</option>
        <option value="mine">{t('Все мои сообщения','All my messages')}</option>
        <option value="all">{t('Все доступные данные','All available data')}</option>
        <option value="custom">{t('Пользовательский набор','Custom selection')}</option>
      </select></label>
      <div className="checks-grid">{scopes.map(scope=>{
        const kind:Kind|null=scope==='privateGroup'||scope==='publicGroup'?'group':scope==='privateChannel'||scope==='publicChannel'?'channel':scope==='left'?null:scope;
        const checked=!query.excludedScopes.includes(scope)&&(!kind||!query.excludedKinds.includes(kind));
        return <label key={scope} className="check"><input type="checkbox" checked={checked} onChange={e=>{
          const inherited=kind&&query.excludedKinds.includes(kind)?scopes.filter(k=>k!==scope&&
            (kind==='group'&&k.endsWith('Group')||kind==='channel'&&k.endsWith('Channel'))):[];
          const next=[...new Set([...query.excludedScopes,...inherited])].filter(k=>k!==scope);
          setQuery({...query,excludedKinds:query.excludedKinds.filter(k=>k!==kind),excludedScopes:e.target.checked?next:[...next,scope]});
        }}/>{scopeName(scope,t)}</label>;
      })}</div>
      <label className="check"><input type="checkbox" checked={query.ownerOnly} onChange={e=>setQuery({...query,ownerOnly:e.target.checked})}/>{t('Только мои сообщения','My messages only')}</label>
      <ChatPicker catalog={catalog} query={query} setQuery={setQuery} prefs={prefs}/>
    </details>
    <details className="sub-options"><summary>{t('Параметры расчёта','Calculation settings')}</summary>
      <div className="form-grid">
        {(['nightStart','nightEnd'] as const).map((key,i)=><label key={key}>{i?t('Конец ночи','Night ends'):t('Начало ночи','Night starts')}
          <select value={query[key]} onChange={e=>setQuery({...query,[key]:+e.target.value})}>{Array.from({length:24},(_,j)=><option key={j} value={j}>{String(j).padStart(2,'0')}:00</option>)}</select></label>)}
        <label>{t('Пауза между диалогами (ч)','Gap between conversations (hr)')}<input type="number" min="1" max="168" value={query.pauseHours} onChange={e=>setQuery({...query,pauseHours:+e.target.value})}/></label>
        <label>{t('Свои стоп-слова','Custom stop words')}<input placeholder={t('Через пробел или запятую','Use spaces or commas')} value={query.stopWords} onChange={e=>setQuery({...query,stopWords:e.target.value})}/></label>
      </div>
      <label className="check"><input type="checkbox" checked={query.useStopWords} onChange={e=>setQuery({...query,useStopWords:e.target.checked})}/>{t('Фильтровать распространённые слова RU/EN','Exclude common RU/EN words')}</label>
      <label className="check"><input type="checkbox" checked={query.profanity} onChange={e=>setQuery({...query,profanity:e.target.checked})}/>{t('Анализировать нецензурные слова','Analyze explicit words')}</label>
    </details>
    {!valid&&<p className="notice">{t('Проверь даты и допустимый диапазон паузы.','Check your dates and the allowed conversation gap.')}</p>}
    <button className="button primary form-submit" type="submit" disabled={!allow||!valid}>{t('Запустить анализ','Run analysis')}<ArrowRight size={18}/></button>
  </form>;
}
