import type { ChatStats, Stats } from '../data/model.ts';
import type { Language, T } from './locale.ts';
import { number } from './locale.ts';
import type { SaveType } from '../platform/types.ts';
import type { Story } from './storyData.ts';

export type Ratio='9:16'|'1:1'|'16:9';
export type CardOptions={ratio:Ratio;owner:boolean;people:boolean;chats:boolean;details:boolean;explicit:boolean;hiddenMetrics:string[]};
export const dimensions:Record<Ratio,[number,number]>={'9:16':[1080,1920],'1:1':[1080,1080],'16:9':[1920,1080]};
const palettes:Record<string,[string,string,string]>={violet:['#130f2d','#4b36bb','#c6bdff'],
  mint:['#092024','#12685f','#85f6d4'],peach:['#2c1426','#992e4e','#ffca9e'],sky:['#091834','#2548a3','#96d6ff'],rose:['#270d29','#862d77','#ff9ed6']};
export async function save(blob:Blob,name:string,type:SaveType) {
  if(window.wrappedNative)return window.wrappedNative.save(type,name,await blob.arrayBuffer());
  download(blob,name);return true;
}
export function download(blob:Blob,name:string) {
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;a.download=name;
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}
export function cardContent(story:Story,opts:CardOptions,lang:Language,t:T) {
  const concealed = story.sensitive==='owner'&&!opts.owner || story.sensitive==='people'&&!opts.people ||
    story.sensitive==='chats'&&!opts.chats || story.sensitive==='explicit'&&!opts.explicit || story.sensitive==='words';
  const display=opts.details && !concealed;
  const title=story.sensitive==='explicit'&&!opts.explicit?t('Твой год в Telegram','Your year on Telegram'):story.title;
  const value=typeof story.value==='number'?number(story.value,lang):story.value;
  return {title,value:(display||story.id==='intro')?value:undefined,
    copy:display?story.copy:undefined,
    lines:display?(story.facts?.filter(([key])=>!opts.hiddenMetrics.includes(key)).slice(0,5).map(([k,v])=>k+'  ·  '+v)??story.chart?.filter(([key])=>!opts.hiddenMetrics.includes(key)).slice(0,5).map(([k,v])=>k+'  ·  '+number(v,lang))??[]):[]};
}
function writeLines(ctx:CanvasRenderingContext2D,value:string,x:number,y:number,width:number,lineHeight:number,limit:number) {
  if(!value) return y;
  const all=value.replace(/\s+/gu,' ').trim();
  const segments=new Intl.Segmenter('und',{granularity:'grapheme'});
  const lines:string[]=[];
  let line='';
  for(const {segment} of segments.segment(all.slice(0,420))) {
    if(ctx.measureText(line+segment).width>width&&line) {
      const split=line.lastIndexOf(' ');
      if(split>=0){lines.push(line.slice(0,split));line=line.slice(split+1)+segment;}
      else {lines.push(line);line=segment.trimStart();}
      if(lines.length>=limit) break;
    } else line+=segment;
  }
  if(lines.length<limit)lines.push(line.trim());
  else {
    let v=lines[limit-1];
    while(v.length && ctx.measureText(v+'…').width>width)v=v.slice(0,-1);
    lines[limit-1]=v+'…';
  }
  for(const row of lines){ctx.fillText(row,x,y);y+=lineHeight;}
  return y;
}
export async function makeCard(story:Story,opts:CardOptions,lang:Language,t:T,period:string,demo:boolean) {
  await document.fonts.ready;
  const canvas=document.createElement('canvas');
  [canvas.width,canvas.height]=dimensions[opts.ratio];
  const ctx=canvas.getContext('2d');
  if(!ctx)throw new Error('canvas');
  const w=canvas.width,h=canvas.height, margin=74;
  const [ink,shade,accent]=palettes[story.skin??'violet'];
  ctx.fillStyle=ink;ctx.fillRect(0,0,w,h);
  const glow=ctx.createRadialGradient(w*.79,h*.28,12,w*.79,h*.28,w*.65);
  glow.addColorStop(0,shade);glow.addColorStop(1,ink);
  ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
  ctx.save();ctx.translate(w*.73,h*.34);ctx.rotate(-.53);
  ctx.strokeStyle=accent;ctx.globalAlpha=.35;
  for(let i=0;i<8;i++){
    ctx.lineWidth=i===5?4:1.6;ctx.beginPath();ctx.ellipse(0,0,w*(.16+i*.024),w*(.046+i*.018),0,0,Math.PI*2);ctx.stroke();
  }
  ctx.globalAlpha=.8;
  ctx.fillStyle=accent;
  for(const [x,y,size] of [[-w*.14,-w*.124,16],[w*.32,18,24],[w*.18,w*.16,10]]) {
    ctx.beginPath();ctx.moveTo(x,y-size);ctx.quadraticCurveTo(x,y,x+size,y);ctx.quadraticCurveTo(x,y,x,y+size);
    ctx.quadraticCurveTo(x,y,x-size,y);ctx.quadraticCurveTo(x,y,x,y-size);ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle='#ffffff33';ctx.lineWidth=2;ctx.strokeRect(32,32,w-64,h-64);
  ctx.font='800 32px "Manrope Variable", sans-serif';ctx.fillStyle='#fff';ctx.fillText('Telegram Wrapped',margin,113);
  ctx.fillStyle=accent;ctx.font='650 24px "Manrope Variable", sans-serif';
  ctx.textAlign='right';ctx.fillText(demo?t('ДЕМОНСТРАЦИЯ','DEMO'):period,w-margin,113);ctx.textAlign='left';
  const content=cardContent(story,opts,lang,t);
  const wide=opts.ratio==='16:9', tall=opts.ratio==='9:16';
  const width=wide?w*.55:w-margin*2;
  let y=tall?Math.round(h*.40):Math.round(h*.32);
  ctx.font='800 '+(wide?'92':'72')+'px "Manrope Variable", sans-serif';ctx.fillStyle='#fff';
  y=writeLines(ctx,content.title,margin,y,width,wide?95:78,2);
  if(content.value) {
    ctx.fillStyle=accent;
    ctx.font='850 '+(content.value.length>15?'76':'132')+'px "Manrope Variable", sans-serif';
    y=writeLines(ctx,content.value,margin,y+(content.value.length>15?30:70),width,content.value.length>15?82:125,1);
  }
  ctx.fillStyle='#f0ecff';ctx.font='600 29px "Manrope Variable", sans-serif';
  if(content.copy && y<h-220) y=writeLines(ctx,content.copy,margin,y+8,width,39,2)+27;
  ctx.fillStyle='#e7e1fb';ctx.font='650 28px "Manrope Variable", sans-serif';
  for(const line of content.lines) {
    if(y>h-172)break;
    y=writeLines(ctx,line,margin,y,width,43,1);
  }
  ctx.strokeStyle='#ffffff4d';ctx.beginPath();ctx.moveTo(margin,h-145);ctx.lineTo(w-margin,h-145);ctx.stroke();
  ctx.fillStyle='#e1dded';ctx.font='600 26px "Manrope Variable", sans-serif';
  ctx.fillText(t('Персональные итоги · Независимый проект','Your personal recap · Independent project'),margin,h-91);
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('png')),'image/png'));
  return blob;
}
const anonymize=(c:ChatStats,index:number)=>({
  index:index+1,kind:c.kind,scope:c.scope,left:c.left,visibility:c.visibility,sent:c.sent,others:c.other,unknown:c.unknown,activeDays:c.active,streak:c.streak,
  days:c.days,months:c.months,firstDay:c.first,bestDay:c.best,mine:c.mine,theirs:c.theirs,calls:c.calls,reply:c.reply,starts:c.starts,
  wordFrequency:c.words.map(([,frequency])=>frequency),emojiFrequency:c.emoji.map(([,frequency])=>frequency),
  otherWordFrequency:c.theirWords.map(([,frequency])=>frequency),otherEmojiFrequency:c.theirEmoji.map(([,frequency])=>frequency),
});
export function exportJson(s:Stats,demo:boolean) {
  const report={version:1,demo,period:{start:s.query.start,end:s.query.end,zone:s.query.zone},coverage:[s.observedStart,s.observedEnd],
    sent:s.sent,directReceived:s.received,groupOthers:s.groupOthers,otherKnown:s.others,unknown:s.unknown,excluded:s.excluded,
    categories:s.categories,days:s.days,months:s.months,hour:s.hour,weekday:s.weekday,activeDays:s.active,streak:s.streak,
    bestDay:s.bestDay,bestMonth:s.bestMonth,night:{start:s.query.nightStart,end:s.query.nightEnd,count:s.night},
    wordCount:s.wordCount,textCount:s.textCount,characters:s.characters,longest:s.longest,
    wordFrequency:s.words.map(([,frequency])=>frequency),emojiFrequency:s.emoji.map(([,frequency])=>frequency),
    textDetail:{letters:s.textDetail.letters,punctuation:s.textDetail.punctuation,symbols:s.textDetail.symbols,digits:s.textDetail.digits,
      expressions:s.textDetail.expressions?.map(([,count])=>count)??null, distinctWords:s.textDetail.distinctWords,
      emojiMessages:s.textDetail.emojiMessages,lines:s.textDetail.lines,whitespace:s.textDetail.whitespace,
      yearVocabulary:s.textDetail.yearVocabulary.map(({year,distinct})=>({year,distinct}))},
    metadata:{stories:s.more.stories,replies:s.more.replies,forwarded:s.more.forwarded,edited:s.more.edited,links:s.more.links,music:s.more.music,
      domainFrequency:s.more.domains.map(([,count])=>count),stickerFrequency:s.more.stickers.map(([,count])=>count),reactionFrequency:s.more.reactions?.map(([,count])=>count)??null},
    habits:{peakHour:s.insights.hour,peakWeek:s.insights.week,longestGap:s.insights.longestGap,weekday:s.insights.weekday,weekend:s.insights.weekend,yearly:s.insights.yearlyHabits},
    profanityMatches:s.profanityMonths,voice:s.voice,video:s.video,media:s.media,calls:s.calls,reply:s.reply,starts:s.starts,
    pauseHours:s.query.pauseHours,halves:s.halves,quality:s.quality,chats:s.chats.map(anonymize)};
  return save(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}),'wrapped-anonymous.json','json');
}
export function exportCsv(s:Stats,demo:boolean) {
  const rows:(string|number)[][]=[['dimension','label','sent','other','unknown','active_days','demo'],
    ['total','all',s.sent,s.received+s.groupOthers+s.others,s.unknown,s.active,String(demo)]];
  for(const [d,n] of Object.entries(s.days).sort())rows.push(['day',d,n,'','','',String(demo)]);
  for(const [m,n] of Object.entries(s.months).sort())rows.push(['month',m,n,'','','',String(demo)]);
  s.chats.forEach((c,i)=>rows.push([c.kind,'chat-'+(i+1),c.sent,c.other,c.unknown,c.active,String(demo)]));
  const encode=(v:string|number)=>'"'+String(v).replaceAll('"','""')+'"';
  return save(new Blob(['\ufeff',rows.map(r=>r.map(encode).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),'wrapped-stats.csv','csv');
}
