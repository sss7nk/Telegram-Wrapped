import { kinds, scopes } from './model.ts';
import type { ChatStats, Dataset, Duration, Pair, Progress, Query, Reply, Row, Stats, Visibility } from './model.ts';
import type { AttachmentRank } from './media.ts';
import { createInsights } from './insights.ts';
import { clock, shiftDay, streakOf, utcDay, weekdayOf } from './time.ts';
import { bump, createTextAnalyzer, createTextDetail, rank, tally } from './text.ts';

export const defaultQuery = (year:number):Query => ({
  owner:'',start:year+'-01-01',end:year+'-12-31',zone:Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  only:'',excludedKinds:['channel','bot','saved','other'],excludedScopes:['left'],confirmedGroups:[],ownerOnly:false,
  excludedChats:[],nightStart:0,nightEnd:6,pauseHours:24,useStopWords:true,stopWords:'',profanity:false,
});
const duration = ():Duration => ({count:0,timed:0,seconds:0,min:null,max:0,maxDay:'',bins:[0,0,0,0,0]});
function addDuration(bucket:Duration,row:Row,day:string) {
  bucket.count++;
  if (row.duration !== null) {
    bucket.timed++;
    bucket.seconds += row.duration;
    bucket.min=Math.min(bucket.min??row.duration,row.duration);
    if(row.duration>bucket.max||row.duration===bucket.max&&day<bucket.maxDay){bucket.max=row.duration;bucket.maxDay=day;}
    const idx=row.duration<15?0:row.duration<60?1:row.duration<180?2:row.duration<600?3:4;
    bucket.bins[idx]++;
  }
}
function samples() { return { values: [] as number[], explicit: 0 }; }
function summarize(sample: ReturnType<typeof samples>):Reply {
  const values = sample.values.sort((a,b)=>a-b);
  const mid = Math.floor(values.length/2);
  return {count:values.length,median:values.length?(values[mid]+values[Math.floor((values.length-1)/2)])/2:null,
    p90:values.length?values[Math.ceil(values.length*.9)-1]:null,explicit:sample.explicit};
}

export function analyze(dataset:Dataset, q:Query, report:(p:Progress)=>void=()=>{}, retainLongest?:(text:string)=>void):Stats {
  const mapStamp = clock(q.zone), insights=createInsights();
  const dayCache=new Map<string,number>();
  const weekdayIndex=(day:string)=>{let hit=dayCache.get(day);if(hit===undefined){hit=weekdayOf(day);dayCache.set(day,hit);}return hit;};
  const excludedChats = new Set(q.excludedChats);
  const excludedKinds = new Set(q.excludedKinds);
  const excludedScopes = new Set(q.excludedScopes), confirmedGroups=new Set(q.confirmedGroups);
  const scopeCounts=Object.fromEntries(scopes.map(scope=>[scope,0])) as Stats['scopes'];
  const byYear=new Map<string,number>(), domains=new Map<string,number>(),stickers=new Map<string,number>(),reactions=new Map<string,number>();
  let replies=0,forwarded=0,edited=0,links=0,music=0,hasReactions=false,newPeople=0;
  let profileStories:number|null=null;
  if(dataset.stories!==null){
    profileStories=dataset.stories.reduce((count,row)=>{
      const day=mapStamp(row.time,row.wall).slice(0,10);
      return count+Number(day>=q.start&&day<=q.end);
    },0);
  }
  const categories = Object.fromEntries(kinds.map(kind=>[kind,0])) as Stats['categories'];
  const name = dataset.catalog.participants.find(p=>p.id === q.owner)?.name ?? '';
  const globalText = tally(), profanity = new Map<string,number>(), profanityMonths = new Map<string,number>();
  const media = new Map<string,number>(), days = new Map<string,number>(), archiveDays=new Map<string,number>(), months = new Map<string,number>();
  const gallery=new Map<string,AttachmentRank>();
  const textInfo = createTextAnalyzer(q), detail=createTextDetail(q.start.slice(0,4)!==q.end.slice(0,4));
  const voice = duration(), video = duration(), calls = duration();
  const weekday = Array<number>(7).fill(0), hour = Array<number>(24).fill(0);
  const chats: ChatStats[] = [];
  const globalMine = samples(), globalTheirs = samples();
  const allStarts:[number,number] = [0,0];
  const midpoint = shiftDay(q.start,Math.floor((utcDay(q.end)-utcDay(q.start))/864e5/2)+1);
  const halves = [0,1].map(()=>({sent:0,voice:0,active:0,people:0,days:new Set<string>(),chats:new Set<string>()}));
  let sent=0, received=0, groupOthers=0, others=0, unknown=0, night=0, excluded=0, processed=0;
  let observedStart='', observedEnd='', characters=0, wordCount=0,textCount=0;
  let longest: Stats['longest'] = null, longestText='';
  const pause = q.pauseHours*3600e3;
  const maxReply = 48*3600e3;
  report({phase:'activity',count:0});
  let lastReport = performance.now();

  for(const {info,rows} of dataset.chats.values()) {
    const filtered = !!q.only ? info.key!==q.only :
      excludedChats.has(info.key) || excludedKinds.has(info.kind) || excludedScopes.has(info.scope) || info.left&&excludedScopes.has('left');
    const cDays=new Map<string,number>(), cMonths=new Map<string,number>(),cYears=new Map<string,number>();
    const mine=[duration(),duration()], theirs=[duration(),duration()], cCalls=duration();
    const cMine=samples(), cTheirs=samples();
    const theirText = tally();
    const starts:[number,number]=[0,0];
    const canPair = info.kind === 'personal';
    const peer = info.key.startsWith('user:') ? 'user'+info.key.slice(5) : null;
    let otherId = peer === q.owner ? null : peer;
    let hasOwner=false, hasOther=false, multipleOthers=false, firstGroupOther='', firstAvailable='';
    const referenced = new Map<string,Row>();
    let outgoing=0, incoming=0, unidentified=0;
    let previous: Row | null = null, prevSide = -1;
    let first = '',lastContactDay='';
    let returning:{days:number;day:string}|null=null;
    const directionHalves:[number,number]=[0,0];

    for(const row of rows) {
      processed++;
      if ((processed & 8191) === 0 && performance.now()-lastReport > 75) {
        report({phase:'activity',count:processed});
        lastReport = performance.now();
      }
      if (row.service && !row.call) continue;
      const stamp = mapStamp(row.time,row.wall);
      const day = stamp.slice(0,10);
      if (!observedStart || day < observedStart) observedStart=day;
      if (day > observedEnd) observedEnd=day;
      if(!row.service) {
        if(!filtered&&row.sender===q.owner)bump(archiveDays,day);
        if(!firstAvailable||day<firstAvailable)firstAvailable=day;
        if(!filtered&&canPair&&row.sender&&day!==lastContactDay){
          const gap=lastContactDay?Math.round((utcDay(day)-utcDay(lastContactDay))/864e5)-1:0;
          if(day>=q.start&&day<=q.end&&gap>=30&&(!returning||gap>returning.days))returning={days:gap,day};
          lastContactDay=day;
        }
        if(row.sender===q.owner)hasOwner=true;
        else if(row.sender){
          hasOther=true;
          if(!firstGroupOther)firstGroupOther=row.sender;
          else if(row.sender!==firstGroupOther)multipleOthers=true;
        }
      }
      if (filtered || day < q.start || day > q.end || q.ownerOnly && !row.call && row.sender!==q.owner) { excluded++; continue; }
      if (row.call) { addDuration(calls,row,day); addDuration(cCalls,row,day); continue; }
      if (!first || day < first) first = day;
      const month = day.slice(0,7);
      bump(cDays,day); bump(cMonths,month); bump(cYears,day.slice(0,4));
      const isMine = row.sender === q.owner;
      const attachment=row.extra?.attachment;
      if(attachment){
        const key=attachment.kind+':'+attachment.key;
        const received=Number(!!row.sender&&!isMine);
        const previous=gallery.get(key);
        if(!previous)gallery.set(key,{...attachment,key,count:1,sent:Number(isMine),received,
          emoji:row.extra?.sticker,duration:row.duration,shortest:row.duration,day,chat:info.name});
        else{
          previous.count++;
          previous.sent+=Number(isMine);
          previous.received+=received;
          if(row.duration!==null){
            previous.duration=Math.max(previous.duration??0,row.duration);
            previous.shortest=Math.min(previous.shortest??row.duration,row.duration);
          }
          if(day>previous.day){previous.day=day;previous.chat=info.name;}
        }
      }
      if(row.sender)directionHalves[day<midpoint?0:1]++;
      if (row.sender && !isMine && canPair) { otherId ??= row.sender; }
      const side = isMine ? 0 : row.sender && canPair && row.sender === otherId ? 1 : -1;
      if (canPair) {
        if (side >= 0 && previous && prevSide >= 0 && previous.wall === row.wall) {
          const gap = row.time-previous.time;
          if (gap >= pause) starts[side === 0 ? 0 : 1]++;
          if (side !== prevSide && gap > 0 && gap < pause) {
            const selected = row.reply === null ? previous : referenced.get(row.reply);
            const time = selected && selected.wall === row.wall ? row.time-selected.time : -1;
            if (time > 0 && time <= maxReply && time < pause) {
              const cSample = side===0?cMine:cTheirs;
              const gSample = side===0?globalMine:globalTheirs;
              cSample.values.push(time/1000); gSample.values.push(time/1000);
              if (row.reply !== null) { cSample.explicit++; gSample.explicit++; }
            }
          }
        }
        if (side < 0 || side !== prevSide || previous?.wall !== row.wall) referenced.clear();
        if (side >= 0 && row.id !== null) referenced.set(row.id,row);
        previous=row; prevSide=side;
      }
      if (!isMine) {
        if (!row.sender) { unknown++; unidentified++; continue; }
        incoming++;
        if (info.kind==='personal') {
          received++;
          if (q.only && row.text) textInfo(row.text,theirText);
        } else if (info.kind==='group') groupOthers++;
        else others++;
        if (row.media==='voice') addDuration(theirs[0],row,day);
        if (row.media==='round') addDuration(theirs[1],row,day);
        continue;
      }
      outgoing++; sent++;
      bump(days,day); bump(months,month); bump(byYear,day.slice(0,4));
      if(row.reply!==null)replies++;
      if(row.extra?.forwarded)forwarded++;
      if(row.extra?.edited!==undefined)edited++;
      if(row.extra?.music)music++;
      if(row.extra?.sticker)bump(stickers,row.extra.sticker);
      for(const value of row.extra?.domains??[]){links++;if(value)bump(domains,value);}
      if(row.extra?.reactions){
        hasReactions=true;
        for(const [kind,count] of row.extra.reactions)bump(reactions,kind,count);
      }
      const h = Number(stamp.slice(11,13));
      hour[h]++; weekday[weekdayIndex(day)]++;
      const isNight=q.nightStart<q.nightEnd?h>=q.nightStart&&h<q.nightEnd:
        q.nightStart>q.nightEnd&&(h>=q.nightStart||h<q.nightEnd);
      if(isNight)night++;
      const half = halves[day < midpoint ? 0 : 1];
      half.sent++; half.days.add(day);
      if (canPair) half.chats.add(info.key);
      if (row.media) bump(media,row.media);
      if (row.media==='voice') { addDuration(voice,row,day); addDuration(mine[0],row,day); half.voice++; }
      if (row.media==='round') { addDuration(video,row,day); addDuration(mine[1],row,day); }
      let size=0;
      if (row.text) {
        const {count,characters:measured,hit}=textInfo(row.text,globalText,q.profanity?profanity:undefined,detail,day.slice(0,4));
        if (hit) bump(profanityMonths,month,hit);
        size=measured;characters+=size; wordCount+=count; textCount++;
        if (!longest || size>longest.characters) {
          longest = {day,characters:size,words:count};
          longestText = row.text;
        }
      }
      insights.outgoing(stamp,row.text,size,isNight,row.media==='voice');
    }
    const active = cDays.size;
    if (active || cCalls.count) {
      categories[info.kind]++;
      scopeCounts[info.scope]++;
      if(info.left)scopeCounts.left++;
      if(canPair&&(outgoing||incoming)&&firstAvailable>=q.start&&firstAvailable<=q.end)newPeople++;
      const visibility:Visibility=info.kind!=='group'?'unknown':
        confirmedGroups.has(info.key)?'confirmed':hasOther&&(hasOwner||multipleOthers)?'multiple':hasOwner&&!hasOther?'own':'unknown';
      allStarts[0]+=starts[0]; allStarts[1]+=starts[1];
      const single = !!q.only;
      insights.person({info,monthly:cMonths,yearly:cYears,days:cDays,halves:directionHalves,returning});
      const weeks=new Map<string,number>();
      if(canPair)for(const [day,count] of cDays)bump(weeks,shiftDay(day,-weekdayIndex(day)),count);
      chats.push({...info,
        sent:outgoing, other:incoming, unknown:unidentified, active, first,firstAvailable,visibility,byYear:Object.fromEntries(cYears),bestWeek:rank(weeks,1)[0]??null,
        best:rank(cDays,1)[0]??null, streak:streakOf(cDays.keys()),
        days:single?Object.fromEntries(cDays):{}, months:single?Object.fromEntries(cMonths):{},
        mine,theirs,calls:cCalls,reply:{mine:summarize(cMine),theirs:summarize(cTheirs)},starts,
        words:single?rank(globalText.words):[],emoji:single?rank(globalText.emoji):[],
        theirWords:rank(theirText.words),theirEmoji:rank(theirText.emoji),
      });
    }
  }
  report({phase:'chats',count:processed});
  const total = (a:ChatStats)=>a.sent+a.other;
  chats.sort((a,b)=>total(b)-total(a) || a.key.localeCompare(b.key));
  const people=chats.filter(c=>c.kind==='personal' && total(c)>0);
  const groups=chats.filter(c=>c.kind==='group' && total(c)>0);
  const sideHalf = (i:number) => {
    const half=halves[i];
    return {sent:half.sent,voice:half.voice,active:half.days.size,people:half.chats.size};
  };
  report({phase:'prepare',count:processed});
  retainLongest?.(longestText);
  return {
    archiveDays:Object.fromEntries(archiveDays),insights:insights.finish(days),textDetail:detail.result(globalText.words.size),query:q,owner:name,sent,received,groupOthers,others,unknown,chats,people,groups,categories,scopes:scopeCounts,byYear:Object.fromEntries(byYear),
    more:{stories:profileStories,replies,forwarded,edited,links,music,domains:rank(domains),stickers:rank(stickers),reactions:hasReactions?rank(reactions):null,newPeople},
    gallery:[...gallery.values()].sort((a,b)=>b.day.localeCompare(a.day)),
    days:Object.fromEntries(days),
    months:Object.fromEntries(months),hour,weekday,bestDay:rank(days,1)[0]??null,bestMonth:rank(months,1)[0]??null,
    active:days.size,streak:streakOf(days.keys()),night,voice,video,calls,media:rank(media),words:rank(globalText.words),
    emoji:rank(globalText.emoji),profanity:rank(profanity),profanityMonths:Object.fromEntries(profanityMonths),characters,wordCount,
    textCount,longest,reply:{mine:summarize(globalMine),theirs:summarize(globalTheirs)},starts:allStarts,halves:[sideHalf(0),sideHalf(1)],
    quality:dataset.catalog.quality,observedStart,observedEnd,excluded,
  };
}
export function monthSeries(start:string,end:string, values:Record<string,number>):Pair[] {
  let [y,m] = start.split('-').map(Number);
  const months: Pair[] = [];
  for(let i=0;i<1200;i++) {
    const key=`${y}-${String(m).padStart(2,'0')}`;
    if (key>end.slice(0,7)) break;
    months.push([key,values[key]??0]);
    if (++m===13) { m=1; y++; }
  }
  return months;
}
