import { useMemo, useRef, useState } from 'react';
import { ArrowDownToLine, ArrowLeft, ArrowUpRight, BarChart3, CalendarClock, CalendarRange, ChartNoAxesColumn, ChevronRight, Clock3, FlaskConical, FolderOpen, Headphones, HeartHandshake, Image, MessageCircle, Search, SlidersHorizontal, Smile, Upload, Sparkles, Trophy, UsersRound } from 'lucide-react';
import type { ChatStats, Duration, Pair, Stats } from '../data/model.ts';
import { monthSeries } from '../data/analyze.ts';
import { Bars, Heatmap } from './Charts.tsx';
import { Empty } from './kit.tsx';
import { Memories } from './Memories.tsx';
import { Unusual } from './Unusual.tsx';
import { AttachmentRanks } from './AttachmentRanks.tsx';
import { Achievements } from './Achievements.tsx';
import { shiftDay } from '../data/time.ts';
import { Quality, Method } from './Quality.tsx';
import { dayLabel, kindName, scopeName, visibilityName, mediaName, monthLabel, number, percent, seconds, translator, weekdays } from './locale.ts';
import type { Language } from './locale.ts';
import { achievements, durationFacts } from './storyData.ts';

function ChatTable({chats,lang,onChat,onConfirm}:{chats:ChatStats[];lang:Language;onChat:(key:string)=>void;onConfirm?:(key:string,value:boolean)=>void}) {
  const t=translator(lang),[find,setFind]=useState(''),[sort,setSort]=useState('total'),[scroll,setScroll]=useState(0),[choice,setChoice]=useState<string[]>([]);
  const list=useRef<HTMLDivElement>(null);
  const rows=useMemo(()=>chats.filter(c=>c.name.toLowerCase().includes(find.trim().toLowerCase())).sort((a,b)=>
    sort==='name'?a.name.localeCompare(b.name,lang):sort==='sent'?b.sent-a.sent:sort==='days'?b.active-a.active:b.sent+b.other-a.sent-a.other),[chats,find,sort,lang]);
  const height=72, visible=9;
  const virtual=rows.length>24;
  const index=virtual?Math.min(Math.max(0,Math.floor(scroll/height)-3),Math.max(0,rows.length-visible-6)):0;
  const rendered=virtual?rows.slice(index,index+visible+6):rows;
  const resetScroll=()=>{setScroll(0);list.current?.scrollTo(0,0);};
  return <div className="stats-card list-card">
    <div className="table-actions"><label className="search"><Search size={17}/><input aria-label={t('Поиск переписки','Search chats')} placeholder={t('Найти переписку','Find a chat')} value={find} onChange={e=>{setFind(e.target.value);resetScroll();}}/></label>
      <label className="sort-label"><span>{t('Сортировка','Sort')}</span><select value={sort} onChange={e=>{setSort(e.target.value);resetScroll();}}>
        <option value="total">{t('Все сообщения','All messages')}</option><option value="sent">{t('Отправлено','Sent')}</option>
        <option value="days">{t('Активные дни','Active days')}</option><option value="name">{t('По имени','By name')}</option>
      </select></label></div>
    {!rows.length?<Empty t={t}>{t('Переписки по этому фильтру отсутствуют.','No chats match this filter.')}</Empty>:

      <div className={'chat-rows '+(virtual?'virtual-rows':'')} ref={list} tabIndex={virtual?0:undefined} onScroll={e=>{if(virtual)setScroll(e.currentTarget.scrollTop);}}
        style={virtual?{maxHeight:height*visible}:undefined}>
        {virtual&&<div aria-hidden="true" style={{height:index*height}}/>}
        {rendered.map((c,i)=><div className="chat-row" key={c.key} style={virtual?{height}:undefined}>
        <span className="avatar" style={{'--hue':(i*47+246)%360} as React.CSSProperties}>{[...(c.name||'?')][0]}</span>

        <div><strong title={c.name}>{c.name||kindName(c.kind,t)}</strong><small>{number(c.sent,lang)} {t('от тебя','by you')}{c.kind==='group'&&c.visibility==='own'?'':(' · '+number(c.other,lang)+' '+t('от других','by others'))}</small>
          {c.kind==='group'&&<small className="coverage-label">{scopeName(c.scope,t)} · {visibilityName(c.visibility,t)}</small>}</div>
        <span className="chat-days">{number(c.active,lang)} {t('дн.','days')}</span>

        {c.kind==='group'&&onConfirm&&<label className="check confirmed-check" title={t('Подтверждаю, что экспортировал все доступные сообщения','I exported all available entries')}>
          <input type="checkbox" checked={c.visibility==='confirmed'} onChange={e=>onConfirm(c.key,e.target.checked)}/><span>{t('Вся доступная история','All available history')}</span></label>}
        {c.kind==='personal'&&<input type="checkbox" aria-label={t('Добавить к сравнению: ','Compare: ')+c.name}
          checked={choice.includes(c.key)} disabled={choice.length>=4&&!choice.includes(c.key)}
          onChange={e=>setChoice(codes=>e.target.checked?[...codes,c.key]:codes.filter(v=>v!==c.key))}/>}
        {c.kind==='personal'&&<button className="icon-btn" onClick={()=>onChat(c.key)} aria-label={t('Итоги с ','Recap with ')+c.name}><ChevronRight size={19}/></button>}
      </div>)}
      {virtual&&<div aria-hidden="true" style={{height:Math.max(0,rows.length-index-rendered.length)*height}}/>}
      </div>}
    {choice.length>1&&<div className="stats-card"><h3>{t('Сравнение собеседников','Compare contacts')}</h3>
      <dl className="data-grid">{chats.filter(c=>choice.includes(c.key)).map(c=><div key={c.key}><dt>{c.name}</dt><dd>{number(c.sent+c.other,lang)} · {number(c.active,lang)} {t('дн.','days')}</dd></div>)}</dl></div>}
  </div>;
}
function Pairs({items,lang}:{items:Pair[];lang:Language}) {
  const t=translator(lang);
  return items.length?<dl className="data-grid">{items.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{number(v,lang)}</dd></div>)}</dl>:<Empty t={t}/>;
}
function Timed({title,d,lang}:{title:string;d:Duration;lang:Language}) {
  const t=translator(lang);
  return <section className="stats-card"><h3>{title}</h3>{d.count?<><strong className="stat-number">{number(d.count,lang)}</strong>
    <dl className="data-grid">{durationFacts(d,t,lang).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      {d.min!==null&&<div><dt>{t('Самое короткое','Shortest')}</dt><dd>{seconds(d.min,t)}</dd></div>}</dl></>:<Empty t={t}/>}</section>;
}
type Props = {s:Stats;lang:Language;years:number[];demo:boolean;interim:boolean;onStory:()=>void;onFilter:()=>void;
  onExport:()=>void;onChat:(key:string)=>void;onBack:()=>void;tab:string;setTab:(s:string)=>void;onYear:(y:number)=>void;onAllTime:()=>void;
  onUpdate?:(folder:boolean)=>void;onDay:(start:string,end:string)=>void;onConfirmGroup:(key:string,confirm:boolean)=>void;onCompare:(a:number,b:number,same:boolean)=>void;onCompareRanges:(a:[string,string],b:[string,string])=>void;comparison:[Stats,Stats]|null};
export default function Dashboard({s,lang,years,demo,interim,onStory,onFilter,onExport,onChat,onBack,onCompare,onCompareRanges,comparison,tab,setTab,onYear,onAllTime,onUpdate,onDay,onConfirmGroup}:Props) {
  const [method,setMethod]=useState(false);
  const [periods,setPeriods]=useState<[string,string,string,string]>([s.query.start,s.query.end,s.query.start,s.query.end]);
  const [a,setA]=useState(years[0]??+s.query.start.slice(0,4)),[b,setB]=useState(years[1]??+s.query.start.slice(0,4)-1),[same,setSame]=useState(true);
  const t=translator(lang);
  const d=(v:string)=>dayLabel(v,lang);
  const n=(v:number)=>number(v,lang);
  const tabs=[
    ['summary',t('Обзор','Overview'),BarChart3],['people',t('Собеседники','People'),UsersRound],['groups',t('Группы','Groups'),MessageCircle],
    ['activity',t('Активность','Activity'),CalendarRange],['voice',t('Голос и звонки','Voice & calls'),Headphones],['media',t('Медиа','Media'),Image],
    ['lexicon',t('Слова и эмодзи','Words & emoji'),Smile],['memories',t('Воспоминания','Memories'),CalendarClock],
    ['unusual',t('Необычная статистика','Unusual stats'),FlaskConical],['wins',t('Достижения','Milestones'),Trophy],
    ['compare',t('Сравнение','Compare'),ChartNoAxesColumn],['quality',t('Качество данных','Data quality'),HeartHandshake],
  ] as const;
  const current=tabs.find(([id])=>id===tab)??tabs[0];
  const buddy=s.query.only?s.people.find(c=>c.key===s.query.only):undefined;
  const source=monthSeries(s.query.start,s.query.end,buddy?.months??s.months);
  const series=source.map(([m,v])=>[monthLabel(m,lang,true)+(s.query.start.slice(0,4)!==s.query.end.slice(0,4)?' '+m.slice(2,4):''),v] as Pair);
  const facts:[string,string][]=[
    [t('Отправлено','Sent'),n(s.sent)],[t('Получено лично','Direct received'),n(s.received)],[t('Другие участники групп','Other group messages'),s.groupOthers?n(s.groupOthers):'—'],[t('Активные дни','Active days'),n(buddy?.active??s.active)],
  ];
  const statsBar=(a:Stats,b:Stats,v:(s:Stats)=>number)=>n(v(a))+' → '+n(v(b));
  const compareYears=years.includes(b)?years:[...years,b].sort((a,b)=>b-a);
  return <main className="dashboard container">
    <div className="dash-intro">
      <div>
        {buddy&&<button className="text-link back" onClick={onBack}><ArrowLeft size={17}/>{t('К общим итогам','Back to all chats')}</button>}
        <div className="dash-labels"><span className="pill"><BarChart3 size={15}/>{t('Подробная статистика','Detailed stats')}</span>
          {demo&&<span className="pill demo-label">{t('Демо','Demo')}</span>}
          {interim&&<span className="pill">{t('Промежуточные итоги','Year to date')}</span>}</div>
        <h1>{buddy?buddy.name||t('Итоги переписки','Chat recap'):t('Твой год в цифрах','Your year in numbers')}</h1>
        <p>{t('Период','Period')} {d(s.query.start)} — {d(s.query.end)} · {s.query.zone}</p>
        <p>{t('Доступные данные','Available data')} {d(s.observedStart)} — {d(s.observedEnd)}</p>
      </div>
      <div className="dash-actions">
        <button className="button primary" onClick={onStory}><Sparkles size={17}/>{t('Открыть истории','Open stories')}</button>
        <button className="button secondary" onClick={onFilter}><SlidersHorizontal size={17}/>{t('Фильтры','Filters')}</button>
        <button className="button secondary" onClick={onExport}><ArrowDownToLine size={17}/>{t('Экспорт','Export')}</button>
      </div>
    </div>
    <div className="section-actions"><label className="head-select">{t('Быстрый переход к году','Jump to a year')}
      <select aria-label={t('Быстрый переход к году','Jump to a year')} value={s.query.start.slice(0,4)===s.query.end.slice(0,4)&&years.includes(+s.query.start.slice(0,4))?s.query.start.slice(0,4):''}
        onChange={e=>{if(e.target.value)onYear(+e.target.value);}}><option value="">{t('Выбрать год','Select year')}</option>{years.map(y=><option key={y}>{y}</option>)}</select></label>
      <button className="button secondary" onClick={onAllTime}><CalendarRange size={16}/>{t('Всё время','All time')}</button>
      {onUpdate&&<><button className="button secondary" onClick={()=>onUpdate(false)}><Upload size={16}/>{t('Добавить экспорт этого аккаунта','Add export for this account')}</button>
      {(window.wrappedNative||'webkitdirectory' in document.createElement('input'))&&<button className="icon-btn" title={t('Добавить папку экспорта','Add export folder')} aria-label={t('Добавить папку экспорта','Add export folder')} onClick={()=>onUpdate(true)}><FolderOpen size={17}/></button>}</>}
    </div>
    <nav className="dash-tabs" aria-label={t('Разделы статистики','Stats sections')}>{tabs.map(([id,label,Icon])=>
      <button key={id} onClick={()=>setTab(id)} aria-current={tab===id?'page':undefined} className={tab===id?'is-active':''}><Icon size={16}/>{label}</button>)}</nav>
    <section className="dash-section" aria-label={current[1]}>
      <div className="section-title"><h2>{current[1]}</h2><button className="text-link" onClick={()=>setMethod(!method)} aria-expanded={method}>{t('Методика','Method')}</button></div>{method&&<div className="stats-card"><Method t={t}/></div>}
      {tab==='summary'&&<>
        <div className="summary-grid">{facts.map(([label,val])=><div className="summary-metric" key={label}><span>{label}</span><strong>{val}</strong></div>)}</div>
        <div className="dash-grid">
          <section className="stats-card"><h3>{buddy?t('Общая активность','Shared activity'):t('Отправленные по месяцам','Sent messages by month')}</h3><Bars series={series} lang={lang} onSelect={(_,index)=>{const month=source[index][0];const [y,m]=month.split('-').map(Number);
            const end=shiftDay(m===12?(y+1)+'-01-01':y+'-'+String(m+1).padStart(2,'0')+'-01',-1);
            onDay(month+'-01',end);}}/></section>
          <section className="stats-card"><h3>{t('Переписки','Chats')}</h3><Pairs items={Object.entries(s.scopes).map(([k,v])=>[scopeName(k as keyof typeof s.scopes,t),v])} lang={lang}/></section>
        </div>
        {buddy&&<section className="stats-card"><h3>{t('Ваша переписка','Your conversation')}</h3>
          <dl className="data-grid">{[
            [t('Доля твоих сообщений','Your share'),percent(buddy.sent,buddy.sent+buddy.other,lang)],
            [t('Первое доступное сообщение','First available message'),d(buddy.first)],
            [t('Максимальная серия','Longest streak'),n(buddy.streak)],
            [t('Пиковый день','Busiest day'),d(buddy.best?.[0]??'')],
            [t('Пиковая неделя с','Peak week starting'),d(buddy.bestWeek?.[0]??'')],
            [t('Медиана твоих ответов','Your reply median'),seconds(buddy.reply.mine.median,t)],
            [t('Медиана ответов собеседника','Other person’s reply median'),seconds(buddy.reply.theirs.median,t)],
            [t('Инициаторы после паузы · ты / собеседник','Conversation starts · you / other'),buddy.starts.map(n).join(' / ')],
          ].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>}
        {!buddy&&s.people[0]&&<button className="spotlight" onClick={()=>onChat(s.people[0].key)}><HeartHandshake size={23}/><div>
          <small>{t('Человек года','Person of the year')}</small><strong>{s.people[0].name||t('Личная переписка','Direct chat')}</strong></div><ArrowUpRight size={21}/></button>}
      </>}
      {tab==='people'&&<><ChatTable key="people" chats={s.people} lang={lang} onChat={onChat}/>
        {!!s.insights.monthly.length&&<section className="stats-card"><h3>{t('Лидеры по месяцам и годам','Monthly and yearly leaders')}</h3>
        <div className="memory-list">{[...s.insights.yearly,...s.insights.monthly.slice(-12)].map(entry=><button key={entry.period} onClick={()=>onChat(entry.key)}>
          <span><strong>{entry.period} · {entry.name}</strong><small>{n(entry.messages)} {t('записей','messages')}</small></span><ChevronRight size={16}/></button>)}</div></section>}</>}
      {tab==='groups'&&<ChatTable key="groups" chats={s.groups} lang={lang} onChat={onChat} onConfirm={onConfirmGroup}/>}
      {tab==='activity'&&<>
        <section className="stats-card"><h3>{t('Календарь активности','Activity calendar')}</h3><Heatmap key={s.query.start+s.query.end} start={s.query.start} end={s.query.end} days={buddy?.days??s.days} lang={lang} onSelect={day=>onDay(day,day)}/></section>
        <div className="dash-grid"><section className="stats-card"><h3>{t('Отправлено по часам','Sent by hour')}</h3><Bars series={s.hour.map((v,i)=>[String(i).padStart(2,'0'),v])} lang={lang}/></section>
        <section className="stats-card"><h3>{t('Отправлено по дням недели','Sent by weekday')}</h3><Bars series={s.weekday.map((v,i)=>[weekdays(t)[i],v])} lang={lang}/></section></div>
        {!!s.insights.yearlyHabits.length&&<section className="stats-card"><h3>{t('Привычки по годам','Habits by year')}</h3>
          <dl className="data-grid">{s.insights.yearlyHabits.map(h=><div key={h.year}><dt>{h.year}</dt><dd>{String(h.peakHour).padStart(2,'0')}:00 · {percent(h.night,h.sent,lang)} {t('ночью','at night')} · {n(h.voice)} {t('голосовых','voice notes')}</dd></div>)}</dl></section>}
        <section className="stats-card"><h3><Clock3 size={17}/>{t('Ночные сообщения и серия','Night messages and streak')}</h3><Pairs items={[[t('Отправлено ночью','Sent at night'),s.night],[t('Дней подряд','Days in a row'),s.streak],[t('Будни','Weekdays'),s.insights.weekday],[t('Выходные','Weekend'),s.insights.weekend]]} lang={lang}/></section>
      </>}
      {tab==='voice'&&<><div className="dash-grid"><Timed title={t('Твои голосовые','Your voice notes')} d={s.voice} lang={lang}/>
        <Timed title={t('Твои кружочки','Your video notes')} d={s.video} lang={lang}/>
        {buddy&&<><Timed title={t('Голосовые собеседника','Other person’s voice notes')} d={buddy.theirs[0]} lang={lang}/>
          <Timed title={t('Кружочки собеседника','Other person’s video notes')} d={buddy.theirs[1]} lang={lang}/></>}
        <Timed title={t('Состоявшиеся звонки','Completed calls')} d={s.calls} lang={lang}/></div>
        <AttachmentRanks key={JSON.stringify(s.query)} stats={s} lang={lang} timedOnly/></>}
      {tab==='media'&&<>
        <AttachmentRanks key={JSON.stringify(s.query)} stats={s} lang={lang} onFolder={onUpdate?()=>onUpdate(true):undefined}/>
        <section className="stats-card"><h3>{t('Отправленные медиа','Media sent')}</h3><Pairs items={s.media.map(([k,v])=>[mediaName(k,t),v])} lang={lang}/></section>
      </>}
      {tab==='lexicon'&&<div className="dash-grid"><section className="stats-card"><h3>{t('Твои слова','Your words')}</h3><Pairs items={s.words} lang={lang}/></section>
        <section className="stats-card"><h3>{t('Твои эмодзи','Your emoji')}</h3><Pairs items={s.emoji} lang={lang}/></section>
        {buddy&&<><section className="stats-card"><h3>{t('Слова собеседника','Other person’s words')}</h3><Pairs items={buddy.theirWords} lang={lang}/></section>
        <section className="stats-card"><h3>{t('Эмодзи собеседника','Other person’s emoji')}</h3><Pairs items={buddy.theirEmoji} lang={lang}/></section></>}
        {s.query.profanity&&<section className="stats-card"><h3>{t('Нецензурная лексика','Explicit vocabulary')}</h3><p>{t('Совпадения с ограниченным словарём','Limited dictionary matches')}</p><Pairs items={s.profanity} lang={lang}/></section>}</div>}
      {tab==='wins'&&<Achievements stats={s} lang={lang}/>}
      {tab==='memories'&&<Memories s={s} lang={lang} onChat={onChat} onDay={onDay}/>}
      {tab==='unusual'&&<Unusual s={s} lang={lang}/>}
      {tab==='compare'&&<section className="stats-card"><h3>{t('Сравнить годы','Compare years')}</h3>
        <div className="form-grid"><label>{t('Первый год','First year')}<select aria-label={t('Первый год','First year')} value={a} onChange={e=>setA(+e.target.value)}>{years.map(y=><option key={y}>{y}</option>)}</select></label>
        <label>{t('Второй год','Second year')}<select aria-label={t('Второй год','Second year')} value={b} onChange={e=>setB(+e.target.value)}>{compareYears.map(y=><option key={y}>{y}</option>)}</select></label></div>
        <label className="check"><input type="checkbox" checked={same} onChange={e=>setSame(e.target.checked)}/>{t('Одинаковые календарные периоды при неполном текущем годе','Use equal calendar windows for the current partial year')}</label>
        <button className="button secondary" onClick={()=>onCompare(a,b,same)} disabled={a===b||years.length<2}>{t('Сравнить','Compare')}<ArrowUpRight size={17}/></button>
        {years.length<2&&<p>{t('В загруженных данных нужен ещё один год.','Your export needs another year of data.')}</p>}
        <details className="sub-options" style={{marginTop:12}}><summary>{t('Сравнить произвольные периоды','Compare custom periods')}</summary>
          <div className="form-grid">{[t('Период 1 · с','Period 1 · start'),t('Период 1 · по','Period 1 · end'),t('Период 2 · с','Period 2 · start'),t('Период 2 · по','Period 2 · end')].map((label,i)=>
            <label key={i}>{label}<input type="date" min="1900-01-01" max="2100-12-31" value={periods[i]} onChange={e=>{
              const next=periods.slice() as typeof periods;next[i]=e.target.value;setPeriods(next);}}/></label>)}</div>
          <button className="button secondary" onClick={()=>onCompareRanges([periods[0],periods[1]],[periods[2],periods[3]])}
            disabled={periods.some(d=>!d)||periods[0]>periods[1]||periods[2]>periods[3]}>{t('Сравнить периоды','Compare periods')}</button>
        </details>
        {comparison&&<><p>{comparison.map(x=>d(x.query.start)+' — '+d(x.query.end)).join('  /  ')}</p>
          <dl className="data-grid">{[[t('Отправлено','Sent'),statsBar(...comparison,x=>x.sent)],[t('Получено лично','Direct received'),statsBar(...comparison,x=>x.received)],
          [t('Активные дни','Active days'),statsBar(...comparison,x=>x.active)],[t('Личные чаты','Direct chats'),statsBar(...comparison,x=>x.people.length)],
          [t('Голосовые','Voice notes'),statsBar(...comparison,x=>x.voice.count)]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></>}
      </section>}
      {tab==='quality'&&<Quality s={s} lang={lang}/>}
    </section>
  </main>;
}
