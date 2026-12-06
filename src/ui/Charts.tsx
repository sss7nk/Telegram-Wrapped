import { useId, useMemo, useState } from 'react';
import { eachDay, weekdayOf } from '../data/time.ts';
import type { Pair } from '../data/model.ts';
import { dayLabel, number, translator } from './locale.ts';
import type { Language } from './locale.ts';

export function Bars({series,lang,onSelect}:{series:Pair[];lang:Language;onSelect?:(key:string,index:number)=>void}) {
  const [picked,setPicked]=useState<number|null>(null);
  const max=series.reduce((n,[,v])=>Math.max(n,v),1);
  const t=translator(lang);
  const active=picked===null?null:series[picked];
  return <div className="bars-wrap">
    <output className="chart-reading" aria-live="polite">{active?active[0]+' · '+number(active[1],lang):t('Выбери столбец, чтобы увидеть значение','Select a bar to see its value')}</output>
    <div className="bars" style={{gridTemplateColumns:`repeat(${series.length}, minmax(${series.length>14?26:14}px, 1fr))`}}>
      {series.map(([label,value],i)=><button type="button" className={'bar-col '+(i===picked?'picked':'')} title={label+' · '+number(value,lang)} aria-label={label+' · '+number(value,lang)}
        key={label+i} onClick={()=>{setPicked(i);onSelect?.(label,i);}} onFocus={()=>setPicked(i)} onPointerEnter={()=>setPicked(i)}>
        <span className={'bar '+(value===max?'bar-max':'')} style={{height:Math.max(1,value/max*100)+'%',animationDelay:Math.min(350,i*27)+'ms'}}/>
        <small>{label}</small>
      </button>)}
    </div>
  </div>;
}
export function OrbitChart({series,lang}:{series:Pair[];lang:Language}) {
  const grad=useId();
  const max=Math.max(1,...series.map(([,n])=>n));
  const [focus,setFocus]=useState(-1);
  const t=translator(lang);
  return <div className="orbit-chart">
    <svg viewBox="0 0 300 300" role="img" aria-label={t('Круговая диаграмма','Radial chart')}>
      <defs><linearGradient id={grad} gradientUnits="userSpaceOnUse" x1="150" x2="150" y1="80" y2="25"><stop stopColor="var(--story-accent)" stopOpacity=".4"/><stop offset="1" stopColor="var(--story-accent)"/></linearGradient></defs>
      {[71,100,128].map(r=><circle key={r} cx="150" cy="150" r={r} fill="none" stroke="currentColor" opacity=".14" strokeDasharray="3 5"/>)}
      {series.map(([k,v],i)=><g key={k+i} transform={`rotate(${i*360/series.length} 150 150)`}>
        <title>{k} · {number(v,lang)}</title>
        <line x1="150" y1="80" x2="150" y2={76-51*v/max} stroke={i===focus?'white':`url(#${grad})`} strokeWidth={series.length>12?'7':'12'} strokeLinecap="round"
          style={{animationDelay:i*22+'ms'}} onPointerEnter={()=>setFocus(i)} onPointerLeave={()=>setFocus(-1)}/>
      </g>)}
      <text x="150" y="146" textAnchor="middle" fill="currentColor" fontSize="18">{focus<0?t('Активность','Activity'):series[focus][0]}</text>
      <text x="150" y="168" textAnchor="middle" fill="var(--story-accent)" fontSize="13">{focus<0?series.length===24?'24 h':'':number(series[focus][1],lang)}</text>
    </svg>
    <label className="orbit-select"><span className="sr-only">{t('Значения графика','Chart values')}</span><select value={focus} onChange={e=>setFocus(+e.target.value)}>
      <option value={-1}>{t('Значения графика','Chart values')}</option>
      {series.map(([k,v],i)=><option key={i} value={i}>{k} · {number(v,lang)}</option>)}
    </select></label>
  </div>;
}

export function Heatmap({start,end,days,lang,onSelect}:{start:string;end:string;days:Record<string,number>;lang:Language;onSelect?:(day:string)=>void}) {
  const years=useMemo(()=>Array.from({length:Number(end.slice(0,4))-Number(start.slice(0,4))+1},(_,i)=>Number(start.slice(0,4))+i),[start,end]);
  const [selected,setSelected]=useState(years.at(-1)!);
  const [day,setDay]=useState('');
  const year=years.includes(selected)?selected:years.at(-1)!;
  const t=translator(lang);
  const begin=year+'-01-01', last=year+'-12-31';
  const dateList=eachDay(begin,last,366);
  const max=dateList.reduce((n,d)=>Math.max(n,days[d]??0),1);
  const reading=day&&dateList.includes(day);
  return <div className="heatmap">
    <div className="heat-head">
      <label><span className="sr-only">{t('Год календаря','Calendar year')}</span>
      <select value={year} onChange={e=>{setSelected(+e.target.value);setDay('');}}>{years.map(y=><option key={y}>{y}</option>)}</select></label>
      <output aria-live="polite">{reading?dayLabel(day,lang)+' · '+number(days[day]??0,lang):t('Выбери дату','Select a date')}</output>
    </div>
    <div className="heat-scroll"><div className="heat-grid">
      {Array.from({length:weekdayOf(begin)},(_,i)=><span key={'gap'+i}/>)}
      {dateList.map(d=>{
        const count=days[d]??0, inside=d>=start&&d<=end;
        const level=count?Math.max(1,Math.ceil(4*Math.sqrt(count/max))):0;
        return inside?<button key={d} tabIndex={d===(day||dateList.find(v=>v>=start))?0:-1} className={'heat-'+level}
          aria-label={dayLabel(d,lang)+' · '+number(count,lang)} title={dayLabel(d,lang)+' · '+number(count,lang)}
          onPointerEnter={()=>setDay(d)} onFocus={()=>setDay(d)} onClick={()=>{setDay(d);onSelect?.(d);}}
          onKeyDown={e=>{const step:Record<string,number>={ArrowDown:1,ArrowUp:-1,ArrowRight:7,ArrowLeft:-7};
            if(e.key in step){e.preventDefault();e.stopPropagation();const next=dateList.indexOf(d)+step[e.key];
              const nextKey=dateList[next];if(nextKey&&nextKey>=start&&nextKey<=end){
                e.currentTarget.parentElement?.querySelector<HTMLElement>('[data-day="'+nextKey+'"]')?.focus();}}}}
          data-day={d}/>:<span className="heat-away" key={d}/>;
      })}
    </div></div>
    <div className="heat-legend"><span>{t('Меньше','Less')}</span>{[0,1,2,3,4].map(v=><i className={'heat-'+v} key={v}/>)}<span>{t('Больше','More')}</span></div>
  </div>;
}
