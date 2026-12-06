import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowDownToLine, ArrowLeft, ArrowRight, BarChart3, ChevronLeft, ChevronRight, Eye, Grid2X2, Maximize, Pause, Play, RotateCcw, Share2, Sparkle, X } from 'lucide-react';
import type { Stats } from '../data/model.ts';
import { StoryArt } from './StoryArt.tsx';
import { Brand, Modal } from './kit.tsx';
import { Bars, Heatmap, OrbitChart } from './Charts.tsx';
import { number, translator } from './locale.ts';
import type { Prefs } from './prefs.ts';
import { createStories } from './storyData.ts';
import type { Story } from './storyData.ts';

function AnimatedNumber({value,locale,enabled}:{value:number;locale:Prefs['lang'];enabled:boolean}) {
  const [n,setN]=useState(enabled?0:value);
  useEffect(()=>{
    if(!enabled){setN(value);return;}
    let id=0;
    const start=performance.now();
    const tick=(now:number)=>{
      const p=Math.min(1,(now-start)/820);
      setN(Math.round(value*(1-(1-p)**3)));
      if(p<1)id=requestAnimationFrame(tick);
    };
    id=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(id);
  },[value,enabled]);
  return <span aria-label={number(value,locale)}><span aria-hidden="true">{number(n,locale)}</span></span>;
}

export default function StoryPlayer({stats,prefs,demo,onExit,onExport,onText,onPeriod,onImport,index,setIndex,interim,hasFuture}:{stats:Stats;prefs:Prefs;demo:boolean;
  onExit:()=>void;onExport:(story:Story,share?:boolean)=>void;onText:()=>void;onPeriod:()=>void;onImport:()=>void;index:number;setIndex:(n:number)=>void;interim:boolean;hasFuture:boolean}) {
  const t=translator(prefs.lang), low=useReducedMotion()||prefs.effects!=='full';
  const stories=useMemo(()=>createStories(stats,prefs.lang,demo).filter(s=>!prefs.hidden.includes(s.id)||s.layout==='finish'),[stats,prefs.lang,prefs.hidden,demo]);
  const i=Math.min(Math.max(0,index),stories.length-1);
  const story=stories[i];
  const [playing,setPlaying]=useState(prefs.autoplay&&!low), [map,setMap]=useState(false), [stamp,setStamp]=useState(0);
  const [elapsed,setElapsed]=useState(0);
  const touch=useRef<{x:number;y:number}|null>(null);
  const storyScroll=useRef<HTMLDivElement>(null);
  const heading=useRef<HTMLHeadingElement>(null);
  const last=i===stories.length-1;
  useEffect(()=>{storyScroll.current?.scrollTo(0,0);},[i,stamp]);
  useEffect(()=>{
    if(!playing||map||last)return;
    let timer=0,prev=0;
    const tick=(now:number)=>{
      if(prev && !document.hidden && !document.querySelector('dialog[open]')) setElapsed(v=>v+(now-prev));
      prev=now;
      timer=requestAnimationFrame(tick);
    };
    timer=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(timer);
  },[i,playing,map,last,stamp]);
  useEffect(()=>{
    if(elapsed>=prefs.speed*1000 && i<stories.length-1){setElapsed(0);setIndex(i+1);}
  },[elapsed,i,stories.length,prefs.speed,setIndex]);
  const move=(n:number)=>{setElapsed(0);setIndex(Math.min(stories.length-1,Math.max(0,n)));};
  const replay=()=>{setElapsed(0);setStamp(s=>s+1);};
  useEffect(()=>{
    function key(e:KeyboardEvent){
      if(map||document.querySelector('dialog[open]')||(e.target instanceof HTMLElement&&['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName)))return;
      if(e.key==='ArrowRight'){e.preventDefault();move(i+1);}
      if(e.key==='ArrowLeft'){e.preventDefault();move(i-1);}
      if(e.key==='Escape'){e.preventDefault();if(window.wrappedNative&&document.documentElement.dataset.fullscreen==='true')void window.wrappedNative.control('fullscreen');else onExit();}
      if(e.key===' '&&!(e.target instanceof HTMLElement&&e.target.closest('button,a'))){e.preventDefault();setPlaying(v=>!v);}
    }
    window.addEventListener('keydown',key);
    return ()=>window.removeEventListener('keydown',key);
  });
  const num=(v:number)=>number(v,prefs.lang);
  const layout=story.layout??'number';
  const entrance=layout==='hero'?{opacity:0,scale:1.04}:layout==='bars'||layout==='calendar'?{opacity:0,clipPath:'inset(0 100% 0 0)'}:
    layout==='list'?{opacity:0,x:20}:layout==='number'?{opacity:0,scale:.94}:{opacity:0,y:16};
  const range=stats.query.start+' → '+stats.query.end;
  const available=stats.observedStart?stats.observedStart+' → '+stats.observedEnd:t('Нет дат','No dates');
  const label=hasFuture&&interim?t('Промежуточные итоги','Year to date'):'';
  return <main className="player" aria-label={t('Истории Wrapped','Wrapped stories')}>
    <header className="player-top">
      <Brand/><span className="player-context">{demo&&<span className="pill demo-label">{t('Демо','Demo')}</span>}{label&&<span className="pill">{label}</span>}</span>
      <div className="player-tools">{window.wrappedNative&&<button className="icon-btn" onClick={()=>void window.wrappedNative?.control('fullscreen')} aria-label={t('Полноэкранный режим','Full screen')}><Maximize size={17}/></button>}<button className="icon-btn" onClick={()=>setMap(true)} aria-label={t('Все истории','All stories')}><Grid2X2 size={19}/></button>
      <button className="icon-btn" onClick={onExit} aria-label={t('Выйти из историй','Exit stories')}><X size={21}/></button></div>
    </header>
    <div className="player-stage">
      <div className="progress-segments" aria-label={t('Прогресс историй','Story progress')}>{stories.map((s,k)=><button key={s.id}
        title={s.title} aria-label={s.title} aria-current={k===i?'step':undefined} onClick={()=>move(k)}>
          <span style={{width:(k<i?100:k>i?0:playing&&!last?Math.min(100,elapsed/prefs.speed/10):100)+'%'}}/></button>)}</div>
      <div className="story-window" ref={storyScroll} onTouchStart={e=>{touch.current={x:e.touches[0].clientX,y:e.touches[0].clientY};}}
        onTouchEnd={e=>{if(!touch.current)return;const x=e.changedTouches[0].clientX-touch.current.x,y=e.changedTouches[0].clientY-touch.current.y;
          if(Math.abs(x)>62&&Math.abs(x)>Math.abs(y)*1.5&&!(e.target as HTMLElement).closest('.heat-scroll,.bars'))move(i+(x<0?1:-1));touch.current=null;}}
        onClick={e=>{if((e.target as HTMLElement).closest('button,a,select,input,.heat-scroll,.bars,svg') || getSelection()?.toString())return;
          const rect=e.currentTarget.getBoundingClientRect(), fraction=(e.clientX-rect.left)/rect.width;
          if(fraction<.22)move(i-1);if(fraction>.78)move(i+1);
        }}>
        <AnimatePresence mode="wait" initial={!low}>
          <motion.article key={story.id+'-'+stamp} className={`story skin-${story.skin??'violet'} layout-${layout} art-${story.id}`}

            initial={low?false:entrance} animate={{opacity:1,y:0,x:0,scale:1,clipPath:'inset(0 0% 0 0)'}}
            exit={low?undefined:{opacity:0,scale:.992}} transition={{duration:low?0:.31}}
            onPointerMove={e=>{if(low||e.pointerType!=='mouse')return; const r=e.currentTarget.getBoundingClientRect();
              e.currentTarget.style.setProperty('--shift-x',((e.clientX-r.left)/r.width-.5)*18+'px');
              e.currentTarget.style.setProperty('--shift-y',((e.clientY-r.top)/r.height-.5)*18+'px');}}
            onPointerLeave={e=>{e.currentTarget.style.removeProperty('--shift-x');e.currentTarget.style.removeProperty('--shift-y');}}>
            <StoryArt story={story} stats={stats}/>
            <div className="story-inner">
              <div className="story-lead">
                <h1 ref={heading} className="story-title">{story.title}</h1>
                {story.value!==undefined&&<div className={'story-value '+(typeof story.value==='string'&&story.value.length>13?'value-text':'')}>
                  {typeof story.value==='number'?<AnimatedNumber value={story.value} enabled={!low} locale={prefs.lang}/>:story.value}
                </div>}
                {story.copy&&<p className="story-copy">{story.copy}</p>}
                {story.note&&<small className="story-note">{story.note}</small>}
              </div>
              {story.chart&&layout==='bars'&&<Bars key={story.id} series={story.chart} lang={prefs.lang}/>}
              {story.chart&&layout==='orbit'&&<OrbitChart key={story.id} series={story.chart} lang={prefs.lang}/>}
              {story.chart&&layout==='list'&&<ol className="story-ranking">{story.chart.map(([k,v],j)=><li key={k+j} style={{'--rank-delay':j*64+'ms'} as React.CSSProperties}>
                <span className="rank-number">{j+1}</span><div><b>{k}</b><span className="rank-track"><i style={{width:(v/(story.chart?.[0][1]||1)*100)+'%'}}/></span></div><strong>{num(v)}</strong></li>)}</ol>}
              {story.chart&&layout==='words'&&<div className="word-cluster">{story.chart.map(([word,count],j)=><span key={word} style={{
                '--weight':1+1.6/(j+1),'--word-delay':j*42+'ms','--word-x':((j%3)-1)*19+'px','--word-y':(j%2?14:-13)+'px',
              } as React.CSSProperties}>{word}<small>{num(count)}</small></span>)}</div>}
              {layout==='calendar'&&<Heatmap start={stats.query.start} end={stats.query.end} days={stats.days} lang={prefs.lang}/>}
              {story.facts&&<dl className="story-facts">{story.facts.map(([k,v],j)=><div key={k+j}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
              {story.id==='longest'&&<button className="button secondary story-action" onClick={()=>{setPlaying(false);onText();}}><Eye size={16}/>{t('Показать текст','Reveal message')}</button>}
              {layout==='finish'&&<div className="finish-actions">
                <button className="button primary" onClick={()=>onExport(story,true)}><Share2 size={17}/>{t('Поделиться итогами','Share recap')}</button>
                <button className="button secondary" onClick={()=>onExport(story)}><ArrowDownToLine size={17}/>{t('Сохранить карточку','Save card')}</button>
                <button className="button secondary" onClick={()=>move(0)}><RotateCcw size={17}/>{t('Пересмотреть','Replay')}</button>
                <button className="button secondary" onClick={onExit}><BarChart3 size={17}/>{t('Подробная статистика','Detailed stats')}</button>
                <button className="text-link" onClick={onPeriod}>{t('Выбрать другой период','Choose another period')}</button>
                <button className="text-link" onClick={onImport}>{t('Загрузить другой экспорт','Import another export')}</button>
              </div>}
            </div>
          </motion.article>
        </AnimatePresence>
      </div>
      <div className="player-controls">
        <button className="icon-btn" onClick={()=>move(i-1)} disabled={i===0} aria-label={t('Предыдущая история','Previous story')}><ChevronLeft size={22}/></button>
        <button className="icon-btn" onClick={()=>setPlaying(v=>!v)} aria-label={playing?t('Пауза','Pause autoplay'):t('Автовоспроизведение','Enable autoplay')}>{playing?<Pause size={17}/>:<Play size={17}/>}</button>
        <button className="icon-btn" onClick={replay} aria-label={t('Повторить историю','Replay story')}><RotateCcw size={17}/></button>
        <div className="player-counter" aria-live="polite">{i+1} <span>/ {stories.length}</span></div>
        <button className="icon-btn" onClick={()=>onExport(story)} aria-label={t('Сохранить эту историю','Save this story')}><ArrowDownToLine size={18}/></button>
        <button className="button secondary next-story" onClick={()=>last?onExit():move(i+1)} aria-label={last?t('К статистике','Open stats'):t('Следующая история','Next story')}>
          {last?<ArrowLeft size={18}/>:<ArrowRight size={20}/>}</button>
      </div>
      <div className="player-data"><span>{t('Период','Period')} {range}</span><span>{t('Доступные данные','Available data')} {available}</span></div>
    </div>
    {map&&<Modal title={t('Все истории','All stories')} t={t} onClose={()=>setMap(false)}><ol className="story-map">{stories.map((s,k)=><li key={s.id}>
      <button onClick={()=>{move(k);setMap(false);}} className={i===k?'is-active':''}><span>{String(k+1).padStart(2,'0')}</span>{s.title}<ChevronRight size={16}/></button></li>)}</ol></Modal>}
  </main>;
}
