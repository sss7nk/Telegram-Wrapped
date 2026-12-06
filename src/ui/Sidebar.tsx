import { Activity, AudioLines, BarChart3, CalendarClock, CalendarRange, ChartNoAxesColumn, Clock4, Database, FlaskConical, FolderClock, House, Image, MessageCircle, PanelLeftClose, PanelLeftOpen, Search, Settings2, Smile, Sparkles, Trophy, UsersRound } from 'lucide-react';
import { useState } from 'react';
import { Brand } from './kit.tsx';
import type { T } from './locale.ts';
export function Sidebar({t,hasStats,current,collapsed,toggle,select}:{t:T;hasStats:boolean;current:string;collapsed:boolean;toggle:()=>void;select:(id:string)=>void}) {
  const [search,setSearch]=useState('');
  const items=[
    ['home',t('Главная','Home'),House],['stories',t('Мой Wrapped','My Wrapped'),Sparkles],
    ['summary',t('Подробная статистика','Detailed stats'),BarChart3],['people',t('Люди','People'),UsersRound],
    ['groups',t('Группы','Groups'),MessageCircle],['activity',t('Активность','Activity'),Activity],
    ['lexicon',t('Слова и эмодзи','Words & emoji'),Smile],['memories',t('Воспоминания','Memories'),CalendarClock],
    ['unusual',t('Необычная статистика','Unusual stats'),FlaskConical],['wins',t('Рекорды и достижения','Records & milestones'),Trophy],['compare',t('Сравнение годов','Compare years'),ChartNoAxesColumn],
    ['all-time',t('Итоги за всё время','All-time recap'),FolderClock],['voice',t('Голос и звонки','Voice & calls'),AudioLines],
    ['media',t('Медиа','Media'),Image],['quality',t('Качество данных','Data quality'),Database],
    ['settings',t('Настройки','Settings'),Settings2],
  ] as const;
  const needle=search.toLocaleLowerCase().trim();
  return <aside className={'desktop-sidebar '+(collapsed?'collapsed':'')}>
    <div className="sidebar-top">{!collapsed&&<Brand small/>}<button className="icon-btn" onClick={toggle} aria-label={collapsed?t('Развернуть меню','Expand navigation'):t('Свернуть меню','Collapse navigation')}>
      {collapsed?<PanelLeftOpen size={17}/>:<PanelLeftClose size={17}/>}</button></div>
    {!collapsed&&<label className="search sidebar-search"><Search size={15}/><input aria-label={t('Поиск разделов','Search sections')} placeholder={t('Найти раздел','Find a section')} value={search} onChange={e=>setSearch(e.target.value)}/></label>}
    <nav aria-label={t('Разделы приложения','App sections')}>{items.filter(([,label])=>collapsed||label.toLocaleLowerCase().includes(needle))
      .map(([id,label,Icon])=><button key={id} onClick={()=>select(id)} title={label} aria-label={label} aria-current={current===id?'page':undefined}
        disabled={!hasStats&&id!=='home'&&id!=='settings'}><Icon size={18}/>{!collapsed&&<span>{label}</span>}</button>)}</nav>
  </aside>;
}
