import { Activity, AudioLines, Ban, CalendarDays, Camera, CirclePlay, Flame, Image, Link, MessageCircle, Mic, MoonStar, Orbit, Phone, Reply, Send, Sparkles, Sticker, Trophy, Type, UsersRound, Video, Zap } from 'lucide-react';
import type { Stats } from '../data/model.ts';
import { number, translator } from './locale.ts';
import type { Language, T } from './locale.ts';
import { Empty } from './kit.tsx';
const units=[
  {id:'sent',ru:'Отправленные сообщения',en:'Messages sent',icons:[Send,MessageCircle,Zap,Trophy],levels:[100,1000,10000,100000],value:(s:Stats)=>s.sent},
  {id:'presence',ru:'Дни с сообщениями',en:'Sending days',icons:[Activity,CalendarDays,Orbit,Trophy],levels:[7,30,100,300],value:(s:Stats)=>s.active},
  {id:'streak',ru:'Серия ежедневной активности',en:'Daily streak',icons:[Sparkles,Flame,Zap,Orbit],levels:[3,7,30,100],value:(s:Stats)=>s.streak},
  {id:'voice',ru:'Голосовые сообщения',en:'Voice notes',icons:[Mic,AudioLines,Phone,Zap],levels:[10,100,500,1000],value:(s:Stats)=>s.voice.count},
  {id:'round',ru:'Видеосообщения',en:'Video notes',icons:[CirclePlay,Camera,Video,Trophy],levels:[10,50,100],value:(s:Stats)=>s.video.count},
  {id:'people',ru:'Активные личные чаты',en:'Active direct chats',icons:[UsersRound,MessageCircle,Orbit],levels:[5,15,50],value:(s:Stats)=>s.people.length},
  {id:'night',ru:'Ночные сообщения',en:'Late-night messages',icons:[MoonStar,Flame,Orbit],levels:[25,100,1000],value:(s:Stats)=>s.night},
  {id:'words',ru:'Слова в сообщениях',en:'Words typed',icons:[Type,Activity,Trophy],levels:[1000,10000,100000],value:(s:Stats)=>s.wordCount},
  {id:'media',ru:'Отправленные вложения',en:'Media sent',icons:[Image,Sticker,Camera],levels:[50,250,1000],value:(s:Stats)=>s.media.reduce((sum,[,n])=>sum+n,0)},
  {id:'replies',ru:'Явные ответы',en:'Explicit replies',icons:[Reply,Link,Zap],levels:[25,100,500],value:(s:Stats)=>s.more.replies},
];
const levels=(t:T)=>[t('Бронза','Bronze'),t('Серебро','Silver'),t('Золото','Gold'),t('Платина','Platinum')];
export function earned(s:Stats,lang:Language) {
  const t=translator(lang), tier=levels(t);
  return units.flatMap(unit=>unit.levels.map((target,i)=>({id:unit.id+i,target,title:t(unit.ru,unit.en),tier:tier[i],level:i,
    Icon:unit.icons[i],value:unit.value(s)}))).filter(item=>item.value>=item.target);
}
export function Achievements({stats,lang}:{stats:Stats;lang:Language}) {
  const t=translator(lang), list = earned(stats,lang);
  return list.length?<div className="medals">{list.map(({id,title,tier,Icon,target,level,value})=><article key={id} className={'medal level-'+level}>
    <span className="medal-icon"><Icon size={28}/></span><small>{tier}</small><h3>{title}</h3>
    <span>{number(value,lang)} / {number(target,lang)}</span></article>)}</div>:
    <Empty t={t}>{t('В доступных данных пока нет подтверждённых достижений.','There are no confirmed milestones in the available data yet.')}</Empty>;
}
