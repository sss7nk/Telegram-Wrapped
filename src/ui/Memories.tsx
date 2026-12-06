import { CalendarClock, ChevronRight, History, Orbit, Sparkles } from 'lucide-react';
import type { Stats } from '../data/model.ts';
import { clock } from '../data/time.ts';
import { interestingFacts } from '../data/insights.ts';
import { archiveIntervalLabel } from './timeLabels.ts';
import { Bars } from './Charts.tsx';
import { Empty } from './kit.tsx';
import { dayLabel, number, translator } from './locale.ts';
import type { Language } from './locale.ts';

export function Memories({s,lang,onChat,onDay}:{s:Stats;lang:Language;onChat:(key:string)=>void;onDay:(start:string,end:string)=>void}) {
  const t=translator(lang),template=clock(s.query.zone)(Date.now()).slice(5,10);
  const archives=Object.entries(s.archiveDays).sort((a,b)=>a[0].localeCompare(b[0]));
  const onThisDay=archives.filter(([day])=>day.endsWith(template)).reverse();
  const bestByYear=new Map<string,[string,number]>();
  for(const entry of archives){
    const y=entry[0].slice(0,4);
    if((bestByYear.get(y)?.[1]??0)<entry[1])bestByYear.set(y,entry);
  }
  const jump=(day:string)=>onDay(day,day);
  const renderDays=(rows:[string,number][])=>rows.length?
    <div className="memory-list">{rows.map(([day,v])=><button key={day} onClick={()=>jump(day)}>
      <CalendarClock size={17}/><span><strong>{dayLabel(day,lang)}</strong><small>{number(v,lang)} {t('отправлено','sent')}</small></span><ChevronRight size={16}/>
    </button>)}</div>:<Empty t={t}>{t('В выбранном периоде совпадений нет.','No matches in the selected window.')}</Empty>;
  const facts=interestingFacts(s);
  return <>
    <div className="memories-hero"><Orbit strokeWidth={1}/><div><h3>{t('Лента твоих разговоров','Your conversation timeline')}</h3>
      <p>{t('Пиковые дни, возвращения и переписки, сохранившиеся в экспорте.','Peak days, conversations restarted and chats preserved in the export.')}</p></div></div>
    <div className="dash-grid">
      <section className="stats-card"><h3><History size={17}/>{t('В этот день','On this day')}</h3>{renderDays(onThisDay)}</section>
      <section className="stats-card"><h3><Sparkles size={17}/>{t('Пиковые дни по годам','Peak days by year')}</h3>{renderDays([...bestByYear.values()].reverse())}</section>
    </div>
    <section className="stats-card"><h3>{t('Динамика по годам','Year by year')}</h3>
      {archives.length?<Bars lang={lang} series={[...archives.reduce((map,[date,count])=>{const year=date.slice(0,4);map.set(year,(map.get(year)??0)+count);return map;},new Map<string,number>())].sort()} onSelect={year=>onDay(year+'-01-01',year+'-12-31')}/>:<Empty t={t}/>}</section>
    {!!s.insights.returns.length&&<section className="stats-card"><h3>{t('Диалоги, которые возобновились','Conversations that restarted')}</h3>
      <div className="memory-list">{s.insights.returns.map(c=><button key={c.key} onClick={()=>onChat(c.key)}><MessageBadge text={c.name}/>
        <span><strong>{c.name||t('Личная переписка','Direct chat')}</strong><small>{dayLabel(c.day,lang)} · {c.days} {t('дней без записей','days with no observed messages')}</small></span><ChevronRight size={16}/></button>)}</div></section>}
    {!!s.people.length&&<section className="stats-card"><h3>{t('Первые доступные сообщения','First available messages')}</h3>
      <div className="memory-list">{s.people.slice(0,20).map(c=><button key={c.key} onClick={()=>onChat(c.key)}><MessageBadge text={c.name}/>
        <span><strong>{c.name||t('Личная переписка','Direct chat')}</strong><small>{dayLabel(c.firstAvailable,lang)}</small></span><ChevronRight size={16}/></button>)}</div></section>}
    {!!facts.length&&<section className="stats-card"><h3>{t('Персональные факты','Personal observations')}</h3><dl className="data-grid">
      {facts.map(f=><div key={f.id}><dt>{t(f.ru,f.en)} {f.detail&&'· '+archiveIntervalLabel(f.detail,lang)}</dt><dd>{number(f.value,lang)}</dd></div>)}</dl></section>}
  </>;
}
function MessageBadge({text}:{text:string}) {return <span className="memory-avatar">{[...text][0]||'✦'}</span>;}
