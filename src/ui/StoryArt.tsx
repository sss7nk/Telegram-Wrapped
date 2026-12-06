import { memo, useId } from 'react';
import type { CSSProperties } from 'react';
import type { Stats } from '../data/model.ts';
import { weekdayOf } from '../data/time.ts';
import type { Story } from './storyData.ts';

type Scene='launch'|'dispatch'|'mailroom'|'constellation'|'orbit'|'dialogue'|'timeline'|'clock'|'calendar'|'wave'|'round'|'phone'|'albums'|'emoji'|'type'|'ruler'|'signal'|'crest'|'prism'|'memory'|'poster';

const scenes:Record<string,Scene>={
  intro:'launch',sent:'dispatch',received:'mailroom',social:'constellation',top:'constellation',person:'orbit',group:'dialogue',
  month:'timeline',day:'prism',hour:'clock',night:'clock',weekday:'timeline',streak:'calendar',calendar:'calendar',
  voice:'wave',round:'round',media:'albums',emoji:'emoji',sticker:'emoji',words:'type',profanity:'type',
  volume:'type',longest:'ruler',reply:'clock',starts:'signal',calls:'phone',change:'timeline',style:'prism',
  records:'prism',wins:'crest',finish:'poster',duet:'orbit',balance:'constellation',together:'calendar','duet-flow':'timeline',
  'duet-media':'wave','duet-emoji':'emoji','duet-words':'type','duet-reply':'clock','duet-starts':'signal','duet-calls':'phone','duet-finish':'poster',
  'new-year':'clock','peak-hour':'clock',outlier:'prism','long-gap':'memory',growth:'timeline',published:'albums',memory:'memory',
};

const polar=(cx:number,cy:number,rx:number,ry:number,index:number,count:number,start=0)=>{
  const a=2*Math.PI*index/count+start;
  return [cx+rx*Math.cos(a),cy+ry*Math.sin(a)] as const;
};
const delay=(i:number,unit=42)=>({'--scene-delay':i*unit+'ms'} as CSSProperties);
const radius=(v:number,maximum:number,min=7,max=31)=>min+(max-min)*Math.sqrt(Math.max(0,v)/Math.max(1,maximum));

export const StoryArt=memo(function StoryArt({story,stats}:{story:Story;stats:Stats}) {
  const aid=useId(), kind=scenes[story.id]??'poster', id=story.id;
  const stroke=`url(#${aid})`;
  const values=(story.chart??[]).map(([,v])=>v);
  const contacts=(id==='balance'?values:stats.people.slice(0,7).map(c=>c.sent+c.other));
  const contactHigh=Math.max(1,...contacts);
  const chat=stats.query.only?stats.people.find(c=>c.key===stats.query.only):undefined;
  const seconds=kind==='phone'?stats.calls.max:kind==='round'?stats.video.max:stats.voice.max;
  const waveSource=id==='duet-media'&&chat?[chat.mine[0].count,chat.mine[1].count,chat.theirs[0].count,chat.theirs[1].count]:stats.voice.bins;
  const wave=waveSource.some(Boolean)?waveSource:[stats.voice.count,stats.video.count];
  const waveHigh=Math.max(1,...wave);
  const clockIndex=id==='hour'||id==='peak-hour'
    ?Math.max(0,stats.hour.indexOf(Math.max(...stats.hour)))
    :id==='night'?stats.query.nightStart:id==='new-year'?0:
      Math.round((stats.reply.mine.median??0)/60)%60;
  const clockFine=id==='reply'||id==='duet-reply'?6*clockIndex:15*clockIndex;
  const earliest=kind==='calendar'?Object.keys(stats.days).sort().at(0):undefined;
  const dayCells=earliest?weekdayOf(earliest):0;
  const calendarValues=kind==='calendar'?Object.entries(chat?.days??stats.days).sort(([a],[b])=>a.localeCompare(b)).slice(-49).map(([,count])=>count):[];
  const activeMax=Math.max(1,...calendarValues);
  const trails=id==='received'?stats.received:stats.sent;
  const packets=Math.min(9,Math.max(3,Math.floor(Math.log10(Math.max(1,trails))*2)+3));
  const media=stats.media.slice(0,8).map(([key,v])=>({key,v}));
  const labels=id==='duet-emoji'&&chat?[...chat.emoji,...chat.theirEmoji].slice(0,8):story.chart??[];
  const stars=Math.min(9,Math.max(4,story.facts?.length??4));
  const columns=Math.max(5,Math.min(16,values.length||8)), byMonth=kind==='timeline'?Object.values(stats.months):[];
  const columnHigh=Math.max(1,...values,...byMonth);
  return <svg className={`story-illustration scene-${kind}`} data-scene={kind} viewBox="0 0 560 430" aria-hidden="true">
    <defs>
      <linearGradient id={aid} x1="20%" x2="95%" y1="8%" y2="100%"><stop stopColor="var(--story-accent)" stopOpacity=".93"/>
        <stop offset="1" stopColor="var(--story-accent)" stopOpacity=".23"/></linearGradient>
    </defs>
    {kind==='launch'&&<g className="launch-scene" stroke={stroke} fill="none">
      {[0,1,2].map(i=><path key={i} style={delay(i,140)} className="scene-draw" pathLength="1"
        d={`M${18+i*24} ${344+i*18} Q${250+i*17} ${245+i*22} ${524-i*8} ${37+i*22}`}/>)}
      <path d="M398 128 511 60 461 145 448 117 430 130 437 107Z" fill={stroke} className="launch-plane"/>
      {[0,1,2,3,4].map(i=><circle key={i} style={delay(i,170)} className="scene-point" cx={105+i*95} cy={95+(i*87)%260} r={i%2?3:2} fill={stroke}/>)}
    </g>}
    {(kind==='dispatch'||kind==='mailroom')&&<g stroke={stroke} fill="none" strokeWidth="2">
      {Array.from({length:packets},(_,i)=><g key={i} transform={`translate(${42+i*42} ${248-i*15+(i%3)*23}) rotate(${-16+i*4})`}>
        <g className={kind==='dispatch'?'dispatch-packet':'incoming-packet'} style={delay(i,95)}>
          <rect width={i%3===0?102:80} height={i%3===0?62:49} rx="10" fill={stroke} fillOpacity=".15"/>
          <path d={i%3===0?'m7 6 44 31 44-31':'m6 5 34 24 33-24'}/>
        </g>
      </g>)}
      <path className="scene-draw" pathLength="1" opacity=".58" d="M22 358 Q253 363 530 104 M65 399 Q299 381 535 169"/>
    </g>}
    {(kind==='orbit'||kind==='constellation'||kind==='dialogue')&&<g transform={kind==='orbit'?'rotate(-13 297 218)':undefined} stroke={stroke} fill="none">
      {kind==='orbit'&&[0,1,2].map(i=><ellipse className="orbital-track" key={i} style={delay(i,140)} cx={288} cy={209} rx={108+i*63} ry={60+i*26} strokeWidth={i===0?2:1}
        strokeDasharray={i===2?'4 8':undefined}/>)}
      {kind==='dialogue'&&[0,1,2,3,4].map(i=><g key={i} transform={`translate(${62+(i%2)*151+i*28} ${61+i*55})`}><g className="dialogue-bubble" style={delay(i,74)}>
        <path d="M32 0h110a20 20 0 0 1 20 20v27a20 20 0 0 1-20 20H44L10 84l8-21A21 21 0 0 1 0 43V23A23 23 0 0 1 23 0Z" fill={stroke} fillOpacity=".16" strokeWidth="1.7"/>
        {[36,69,101].map(x=><circle key={x} cx={x} cy={32} r={3.5} fill={stroke}/>)}
      </g></g>)}
      {kind!=='dialogue'&&<>
        {contacts.map((v,i)=>{
          const [x,y]=polar(292,213,i%2===0?167:132,i%2===0?115:88,i,Math.max(3,contacts.length),-.71);
          return <g key={i} style={delay(i,100)}>
            <path className="scene-draw" pathLength="1" d={`M292 213 Q${(x+292)/2+26} ${(y+213)/2-19} ${x} ${y}`} />
            <circle className="scene-point" cx={x} cy={y} r={radius(v,contactHigh)} fill={stroke} fillOpacity=".65"/>
          </g>;
        })}
        <g className="orbit-center"><circle cx={292} cy={213} r={kind==='orbit'?61:40} fill={stroke} fillOpacity=".34" strokeWidth="2"/>
          <circle cx={292} cy={213} r={kind==='orbit'?48:28} fill={stroke} fillOpacity=".54"/></g>
      </>}
    </g>}
    {kind==='timeline'&&<g stroke={stroke} fill="none">
      <path d="M30 342 H529" opacity=".49"/><path d="M59 80V366" opacity=".22"/>
      {Array.from({length:columns},(_,i)=>{
        const value=values[i]??(values.length?0:(byMonth[i]??0));
        const h=12+190*value/columnHigh, x=79+i*(440/columns);
        return <g key={i} style={delay(i,55)}><rect className="timeline-column" x={x} y={342-h} width={Math.min(19,310/columns)} height={h} rx="5" fill={stroke} fillOpacity=".45"/>
          <circle cx={x+7} cy={342} r={2.2} fill={stroke}/></g>;
      })}
      <path className="scene-draw" pathLength="1" opacity=".67" strokeWidth="2" d="M33 332C165 315 215 210 283 229S409 154 525 96"/>
    </g>}
    {kind==='clock'&&<g stroke={stroke} fill="none">
      <circle cx={293} cy={213} r={153} opacity=".35"/><circle cx={293} cy={213} r={131} strokeWidth="2"/>
      {Array.from({length:24},(_,i)=>{
        const a=polar(293,213,122,122,i,24,-Math.PI/2), b=polar(293,213,105,105,i,24,-Math.PI/2);
        return <path key={i} className="clock-tick" style={delay(i,20)} opacity={i%6===0?1:.52} strokeWidth={i%6===0?3:1.2}
          d={`M${a.join(' ')} L${b.join(' ')}`}/>;
      })}
      <g transform={`rotate(${clockFine} 293 213)`}><path className="clock-hand" d="M293 221V106" strokeWidth="4" strokeLinecap="round"/></g>
      <path className="clock-hand" d="m285 211 69 37" strokeWidth="2.5" strokeLinecap="round"/>
      <circle cx={293} cy={213} r={6} fill={stroke}/>
    </g>}
    {kind==='calendar'&&<g stroke={stroke} fill="none" transform={id==='streak'?'rotate(-9 290 215)':'rotate(6 290 215)'}>
      <rect x={87} y={67} width={395} height={289} rx={28} fill={stroke} fillOpacity=".09"/>
      <path d="M87 129h395 M183 45v45 M387 45v45" strokeWidth="3" strokeLinecap="round"/>
      {Array.from({length:49},(_,i)=><rect key={i} className="calendar-cell" style={delay(i,12)} x={119+(i%7)*51} y={147+Math.floor(i/7)*27} rx={4} width={26} height={17}
        fill={stroke} fillOpacity={.11+.77*(calendarValues[(i+dayCells)%49]??0)/activeMax} strokeOpacity=".31"/>)}
      {id==='streak'&&<path className="scene-draw" pathLength="1" d="M129 155H438L445 182H130L131 210H444L444 237H312" strokeWidth="3" strokeLinecap="round"/>}
    </g>}
    {kind==='wave'&&<g stroke={stroke} fill="none">
      <path opacity=".34" d="M24 208H535"/>
      {Array.from({length:37},(_,i)=>{
        const value=wave[Math.min(wave.length-1,Math.floor(i*wave.length/37))]??0;
        const h=6+Math.sqrt(value/waveHigh)*136*(.49+.51*Math.abs(Math.sin(i*1.77)));
        return <rect key={i} className="wave-column" style={delay(i,48)} x={24+i*14} y={209-h} width={6} height={h*2} rx="3" fill={stroke} stroke="none"/>;
      })}
    </g>}
    {(kind==='round'||kind==='phone')&&<g stroke={stroke} fill="none" transform="translate(292 211)">
      {[0,1,2].map(i=><circle key={i} className={kind==='phone'?'call-wave':'round-ring'} style={delay(i,150)} r={73+i*32}
        strokeWidth={i===0?4:1.4} opacity={.8-i*.15} strokeDasharray={i===0&&seconds?undefined:'6 11'}/>)}
      {kind==='round'?<path className="round-play" d="M-19-33 42 0-19 33Z" fill={stroke} strokeWidth="2" strokeLinejoin="round"/>:
        <path className="call-handle" d="M-37-22C-32 19 13 53 44 35l12-15-26-18-14 16C-1 16-19-6-16-18l15-11-18-28-14 9z" fill={stroke}/>}
    </g>}
    {kind==='albums'&&<g stroke={stroke} fill="none">
      {Array.from({length:Math.max(4,media.length)},(_,i)=><g key={i} transform={`translate(${120+(i%4)*87} ${100+Math.floor(i/4)*112}) rotate(${-15+i*4})`}>
        <g className="album-sheet" style={delay(i,95)}><rect width={103} height={94} rx={13} fill={stroke} fillOpacity={.13+.28*(media[i]?.v??0)/Math.max(1,...media.map(m=>m.v))}/>
          <path d="M13 71 39 40 56 60 74 34 92 70" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          <circle cx={33} cy={29} r={8} fill={stroke}/></g>
      </g>)}
    </g>}
    {kind==='emoji'&&<g className="emoji-scene" textAnchor="middle" dominantBaseline="central" fontFamily="'Segoe UI Emoji','Apple Color Emoji',sans-serif">
      {labels.slice(0,8).map(([glyph,value],i)=>{
        const [x,y]=i===0?[319,203]:polar(315,206,169,123,i-1,Math.max(labels.length-1,1),-.93);
        return <g key={glyph+i} transform={`translate(${x} ${y})`}><text className="emoji-glyph" style={delay(i,86)}
          fontSize={i===0?107:radius(value,labels[0][1],28,64)}>{glyph}</text></g>;
      })}
    </g>}
    {(kind==='type'||kind==='ruler')&&<g stroke={stroke} fill="none">
      {kind==='type'&&Array.from({length:12},(_,i)=><path key={i} className="type-rule" style={delay(i,45)} pathLength="1"
        d={`M${83+(i%4)*34} ${71+i*25}H${423+(i%3)*43}`} strokeWidth={i%3===0?5:1.5} opacity={i%2===0?.73:.45}/>)}
      {kind==='ruler'&&<g transform="rotate(-16 283 208)"><rect x={62} y={150} width={431} height={112} rx={15} strokeWidth="2" fill={stroke} fillOpacity=".14"/>
        {Array.from({length:28},(_,i)=><path key={i} className="scene-draw" pathLength="1" style={delay(i,17)} d={`M${75+i*15} 154v${i%5===0?41:22}`}/>)}
        <path className="scene-draw" pathLength="1" d="M88 233h377" strokeWidth="4"/></g>}
    </g>}
    {kind==='signal'&&<g stroke={stroke} fill="none" strokeWidth="2">
      {[0,1,2].map(i=><path key={i} style={delay(i,100)} pathLength="1" className="scene-draw"
        d={`M${51+i*18} ${300+i*28} Q140 ${88-i*16} 282 214 Q411 ${334+i*14} ${522-i*12} ${107+i*17}`}/>)}
      {[156,279,410].map((x,i)=><circle key={x} cx={x} cy={i===1?213:192+i*16} r={12} style={delay(i,145)} className="scene-point" fill={stroke}/>)}
    </g>}
    {(kind==='crest'||kind==='prism')&&<g stroke={stroke} fill="none">
      {kind==='prism'&&[0,1,2,3].map(i=><path key={i} className="prism-shard" style={delay(i,72)} d={`M${74+i*76} 345l66-194 93-57-40 193-119 58Z m0 0 65-121 94-130`}
        fill={stroke} fillOpacity={.13+i*.04} strokeWidth={2}/>)}
      {kind==='crest'&&<g className="crest-reveal" transform="translate(290 210)">
        <path d="M-77-77H77v86C77 60 44 94 0 114c-44-20-77-54-77-105Z" fill={stroke} fillOpacity=".42" strokeWidth="2.5"/>
        <path d="m0-52 15 34 38 5-28 25 6 36L0 29l-31 19 6-36-28-25 38-5Z" fill={stroke}/>
        {Array.from({length:stars},(_,i)=>{const a=polar(0,0,105,105,i,stars,-.82),b=polar(0,0,142,142,i,stars,-.82);
          return <path key={i} className="scene-draw" pathLength="1" style={delay(i,38)} d={`M${a.join(' ')}L${b.join(' ')}`}/>;})}
      </g>}
    </g>}
    {kind==='memory'&&<g stroke={stroke} fill="none" className="memory-scene">
      <path d="M22 342C131 85 245 375 377 151S520 140 550 72" strokeOpacity=".58" strokeWidth="2.3" pathLength="1" className="scene-draw"/>
      <path d="M26 371C136 132 259 411 413 187S528 155 557 127" strokeOpacity=".24" strokeDasharray="5 9"/>
      {[[59,267],[178,210],[286,256],[382,147],[508,147]].map(([x,y],i)=><circle key={i} className="memory-light" style={delay(i,160)} cx={x} cy={y} r={i===2?13:6} fill={stroke}/>)}
    </g>}
    {kind==='poster'&&<g stroke={stroke} fill="none" className="poster-scene">
      {[0,1,2].map(i=><rect key={i} className="poster-layer" style={delay(i,118)} x={126+i*25} y={69+i*16} width={247} height={264} rx={34} transform={`rotate(${-14+i*9} 290 191)`}
        fill={stroke} fillOpacity={.11+i*.09}/>)}
      <path className="scene-draw" pathLength="1" d="M290 100V320M180 210h220m-185-76 150 151m-150 0 150-151" opacity=".55"/>
    </g>}
  </svg>;
});
