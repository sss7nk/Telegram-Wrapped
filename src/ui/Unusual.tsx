import { Clock4, Hash, Link, Mic, Phone, Smile, TextCursor, Video } from 'lucide-react';
import { useState } from 'react';
import { interestingFacts } from '../data/insights.ts';
import type { Duration, Pair, Stats } from '../data/model.ts';
import { Empty } from './kit.tsx';
import { dayLabel, number, percent, seconds, translator } from './locale.ts';
import type { Language } from './locale.ts';

export function Unusual({s,lang}:{s:Stats;lang:Language}) {
  const t=translator(lang),[reveal,setReveal]=useState(false),[wordYear,setWordYear]=useState('');
  const n=(v:number)=>number(v,lang), detail=s.textDetail;
  const facts=interestingFacts(s);
  function frequency(title:string,values:Pair[]) { return values.length>0&&<section className="stats-card"><h3>{title}</h3>
    <dl className="data-grid">{values.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{n(v)}</dd></div>)}</dl></section>; }
  const timed:[string,Duration,typeof Mic][]=[
    [t('Голосовые','Voice notes'),s.voice,Mic],[t('Кружочки','Video notes'),s.video,Video],[t('Звонки','Calls'),s.calls,Phone],
  ];
  const bins=[t('До 15 сек','Under 15 sec'),t('15–59 сек','15–59 sec'),t('1–2 мин','1–2 min'),t('3–9 мин','3–9 min'),t('10 мин и больше','10 min or longer')];
  const metrics:[string,string][]=[
    [t('Разные формы слов в словаре','Distinct terms in the filtered vocabulary'),n(detail.distinctWords)],
    [t('Сообщения с эмодзи','Messages containing emoji'),n(detail.emojiMessages)+' · '+percent(detail.emojiMessages,s.textCount,lang)],
    [t('Переносы строк','Line breaks'),n(detail.lines)],
    [t('Пробельные символы','Whitespace characters'),n(detail.whitespace)],
    [t('Вопросительные сообщения','Messages with a question mark'),n(s.insights.questions)],
    [t('Восклицательные сообщения','Messages with an exclamation mark'),n(s.insights.exclamations)],
    [t('Короткие тексты · до 20 графем','Short texts · up to 20 graphemes'),n(s.insights.short)],
    [t('Длинные тексты · от 200 графем','Long texts · from 200 graphemes'),n(s.insights.long)],
  ];
  const focused=detail.yearVocabulary.find(x=>x.year===wordYear)??detail.yearVocabulary.at(-1);
  return <>
    {!!facts.length&&<div className="odd-grid">{facts.map(f=><div className="odd-fact" key={f.id}>
      <Clock4 size={20}/><strong>{n(f.value)}</strong><span>{t(f.ru,f.en)}</span><small>{f.detail}</small></div>)}</div>}
    <div className="dash-grid">
      {!!s.textCount&&<section className="stats-card"><h3><TextCursor size={17}/>{t('Из чего состоят сообщения','What your messages are made of')}</h3>
        <dl className="data-grid">{metrics.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>}
      {frequency(t('Буквы по частоте','Letter frequency'),detail.letters)}
      {frequency(t('Знаки препинания','Punctuation'),detail.punctuation)}
      {frequency(t('Символы','Symbols'),detail.symbols)}
      {frequency(t('Цифры','Digits'),detail.digits)}
      {frequency(t('Эмодзи','Emoji'),s.emoji)}
      {frequency(t('Эмодзи отправленных стикеров','Emoji of sent stickers'),s.more.stickers)}
      {frequency(t('Домены отправленных ссылок','Domains in sent links'),s.more.domains)}
      {frequency(t('Реакции на твоих сообщениях','Reactions on your messages'),s.more.reactions??[])}
    </div>
    {!!s.textCount&&<section className="stats-card"><h3><Hash size={17}/>{t('Повторяющиеся выражения','Repeated expressions')}</h3>
      <p>{t('Пары и тройки соседних слов, найденные минимум трижды.','Adjacent pairs and triples found at least three times.')}</p>
      {detail.expressions===null?<p>{t('В выборке слишком много разных выражений. Выбери более короткий период.','This window contains too many distinct expressions. Choose a shorter period.')}</p>:
        detail.expressions.length?<><button className="button secondary" onClick={()=>setReveal(v=>!v)}>{reveal?t('Скрыть выражения','Hide expressions'):t('Показать выражения','Reveal expressions')}</button>
        {reveal&&<dl className="data-grid">{detail.expressions.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{n(v)}</dd></div>)}</dl>}</>:<Empty t={t}/>}
    </section>}
    {focused&&<section className="stats-card"><h3>{t('Словарь по годам','Vocabulary by year')}</h3><label className="head-select">{t('Год словаря','Vocabulary year')}
      <select value={focused.year} onChange={e=>setWordYear(e.target.value)}>{detail.yearVocabulary.map(v=><option key={v.year}>{v.year}</option>)}</select></label>
      <p>{n(focused.distinct)} {t('разных форм слов','distinct word forms')}</p>
      <dl className="data-grid">{focused.top.map(([word,count])=><div key={word}><dt>{word}</dt><dd>{n(count)}</dd></div>)}</dl></section>}
    {timed.some(([,v])=>v.timed>0)&&<div className="dash-grid">{timed.filter(([,d])=>d.timed>0).map(([label,d,Icon])=>
      <section className="stats-card" key={label}><h3><Icon size={17}/>{label}</h3><strong className="stat-number">{seconds(d.max,t)}</strong>
        <p>{t('Максимум за период','Maximum in period')} · {dayLabel(d.maxDay,lang)} · {n(d.timed)} / {n(d.count)} {t('с длительностью','with timing')}</p>
        <dl className="data-grid">{d.bins.map((v,i)=><div key={i}><dt>{bins[i]}</dt><dd>{n(v)}</dd></div>)}</dl></section>)}</div>}
    {(s.more.replies>0||s.more.forwarded>0||s.more.edited>0||s.more.links>0||s.more.stories!==null||s.more.music>0)&&
      <section className="stats-card"><h3><Link size={17}/>{t('Дополнительные метаданные','Additional metadata')}</h3>
        <dl className="data-grid">{[
          [t('Ответы через функцию «Ответить»','Messages with an explicit reply reference'),s.more.replies],
          [t('Пересланные сообщения','Forwarded messages'),s.more.forwarded],[t('Отредактированные сообщения','Edited messages'),s.more.edited],
          [t('Отправленные ссылки','Sent links'),s.more.links],[t('Аудиофайлы с данными о треке','Audio files with track metadata'),s.more.music],
          [t('Истории в выгрузке аккаунта','Stories present in account export'),s.more.stories],
        ].map(([label,v])=>v!==null&&Number(v)>0&&<div key={label}><dt>{label}</dt><dd>{n(Number(v))}</dd></div>)}</dl></section>}
    {!s.textCount&&!timed.some(([,d])=>d.timed>0)&&!facts.length&&!s.more.links&&!s.more.replies&&!s.more.forwarded&&!s.more.edited&&!s.more.stories&&<Empty t={t}/>}
  </>;
}
