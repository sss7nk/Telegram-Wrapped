import type { Kind, Scope, Visibility } from '../data/model.ts';
export type Language='ru'|'en';
export type T=(ru:string,en:string)=>string;
export const translator=(lang:Language):T=>(ru,en)=>lang==='ru'?ru:en;
export const number=(n:number,lang:Language)=>new Intl.NumberFormat(lang,{maximumFractionDigits:1}).format(n);
export const percent=(n:number,total:number,lang:Language)=>total ? number(100*n/total,lang)+'%' : '—';
const labels:Record<Kind,[string,string]>={personal:['Личные','Direct'],group:['Группы','Groups'],
  channel:['Каналы','Channels'],bot:['Боты','Bots'],saved:['Избранное','Saved'],other:['Другие','Other']};
export const kindName=(kind:Kind,t:T)=>t(...labels[kind]);
const scopeLabels:Record<Scope,[string,string]>={personal:['Личные','Direct'],privateGroup:['Частные группы','Private groups'],
  publicGroup:['Публичные группы','Public groups'],privateChannel:['Частные каналы','Private channels'],
  publicChannel:['Публичные каналы','Public channels'],bot:['Боты','Bots'],saved:['Избранное','Saved'],
  other:['Другие','Other'],left:['Покинутые сообщества','Left communities']};
export const scopeName=(scope:Scope,t:T)=>t(...scopeLabels[scope]);
const coverage:Record<Visibility,[string,string]>={own:['Только собственные сообщения','Own messages only'],
  multiple:['Есть сообщения нескольких участников','Multiple senders observed'],confirmed:['Доступная история подтверждена пользователем','Available history confirmed by user'],
  unknown:['Полнота истории неизвестна','Coverage unknown']};
export const visibilityName=(visibility:Visibility,t:T)=>t(...coverage[visibility]);
const media:Record<string,[string,string]>={voice:['Голосовые','Voice notes'],round:['Кружочки','Video notes'],video:['Видео','Videos'],
  audio:['Аудио','Audio'],gif:['GIF','GIFs'],sticker:['Стикеры','Stickers'],photo:['Фотографии','Photos'],
  file:['Файлы','Files'],poll:['Опросы','Polls'],contact:['Контакты','Contacts'],location:['Геопозиции','Locations'],other:['Другое','Other']};
export const mediaName=(name:string,t:T)=>Object.hasOwn(media,name)?t(...media[name]):t('Другое','Other');
export function dayLabel(s:string,lang:Language,compact=false) {
  return s ? new Intl.DateTimeFormat(lang,{timeZone:'UTC',day:'numeric',month:compact?'short':'long',year:compact?undefined:'numeric'}).format(new Date(s+'T00:00:00Z')):'—';
}
export const monthLabel=(s:string,lang:Language,short=false)=>
  new Intl.DateTimeFormat(lang,{timeZone:'UTC',month:short?'short':'long'}).format(new Date(s+'-01T00:00:00Z')).replace(/\.$/,'');
export function seconds(value:number|null,t:T) {
  if(value===null) return t('Недостаточно данных','Insufficient data');
  const n=Math.round(value);
  if(n<60)return n+t(' сек',' sec');
  if(n<3600)return Math.floor(n/60)+t(' мин ',' min ')+(n%60)+t(' сек',' sec');
  return Math.floor(n/3600)+t(' ч ',' hr ')+Math.floor(n%3600/60)+t(' мин',' min');
}
export const weekdays=(t:T)=>t('Пн,Вт,Ср,Чт,Пт,Сб,Вс','Mon,Tue,Wed,Thu,Fri,Sat,Sun').split(',');
