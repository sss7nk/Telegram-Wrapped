import type { ChatStats, Duration, Pair, Stats } from '../data/model.ts';
import { interestingFacts } from '../data/insights.ts';
import { monthSeries } from '../data/analyze.ts';
import { dayLabel, kindName, mediaName, monthLabel, number, percent, seconds, translator, weekdays } from './locale.ts';
import type { Language, T } from './locale.ts';

export type Story = {
  id:string; title:string; copy?:string; value?:number|string; note?:string; layout?:'hero'|'number'|'bars'|'orbit'|'list'|'calendar'|'words'|'split'|'finish';
  skin?:'violet'|'mint'|'peach'|'sky'|'rose'; chart?:Pair[]; facts?:[string,string][]; sensitive?:'owner'|'people'|'chats'|'words'|'explicit';
};
export function achievements(s:Stats,t:T,chat?:ChatStats):[string,string][] {
  const tests:[boolean,string,string][]=[
    [s.sent>=100000,t('Сто тысяч сообщений','A hundred thousand messages'),t('100 000 отправлено','100,000 sent')],
    [s.active>=100,t('На связи','Keeping in touch'),t('100 дней с отправленными сообщениями','100 active sending days')],
    [s.voice.count>=1000,t('Голос года','Voice of the year'),t('1 000 голосовых','1,000 voice notes')],
    [s.streak>=7,t('Неделя без пауз','One week running'),t('7 дней подряд','7 days in a row')],
    [s.sent>=1000,t('Первая тысяча','First thousand'),t('1 000 отправлено','1,000 sent')],
    [!!chat && chat.active>=30,t('Месяц в диалоге','A month together'),t('30 общих активных дней','30 shared active days')],
    [!!chat && chat.sent+chat.other>=100,t('Сотня на двоих','A hundred between you'),t('100 сообщений с известным автором','100 messages with a known sender')],
  ];
  return tests.filter(([hit])=>hit).map(([,heading,rule])=>[heading,rule]);
}
export function durationFacts(d:Duration,t:T,lang:Language):[string,string][] {
  return [
    [t('Известна длительность','Timed entries'),number(d.timed,lang)+' / '+number(d.count,lang)],
    [t('Всего по метаданным','Recorded total'),seconds(d.timed?d.seconds:null,t)],
    [t('В среднем','Average'),seconds(d.timed?d.seconds/d.timed:null,t)],
    [t('Самое долгое','Longest'),seconds(d.timed?d.max:null,t)+(d.maxDay?' · '+dayLabel(d.maxDay,lang,true):'')],
  ];
}
export function createStories(s:Stats,lang:Language,demo:boolean):Story[] {
  const t=translator(lang), n=(v:number)=>number(v,lang), p=(v:number,total:number)=>percent(v,total,lang);
  const titlePeriod=s.query.start.slice(0,4)===s.query.end.slice(0,4)?s.query.start.slice(0,4):s.query.start.slice(0,4)+'–'+s.query.end.slice(0,4);
  const months=(values:Record<string,number>)=>monthSeries(s.query.start,s.query.end,values).map(([m,v])=>[monthLabel(m,lang,true)+(titlePeriod.includes('–')?' '+m.slice(2,4):''),v] as Pair);
  const d=(day:string)=>dayLabel(day,lang);
  const safePeriod=d(s.query.start)+' — '+d(s.query.end);
  const lead=s.people[0],group=[...s.groups].sort((a,b)=>b.sent-a.sent||a.key.localeCompare(b.key))[0],wins=achievements(s,t);
  const groupKnown=!s.query.ownerOnly&&s.groups.some(c=>c.other>0);
  const additional:Story[]=interestingFacts(s).slice(0,3).map((f,i)=>({
    id:f.id,title:t(f.ru,f.en),value:f.value,copy:f.detail||t('Дней между активными датами','Days between active dates'),
    note:f.id==='new-year'?t('С 22:00 до 06:00, в выбранном часовом поясе','22:00–06:00 in the selected time zone'):undefined,
    layout:'number',skin:i===0?'peach':i===1?'sky':'rose',sensitive:f.chat?'people':undefined,
  }));
  const memory=s.people.filter(c=>c.firstAvailable).sort((a,b)=>a.firstAvailable.localeCompare(b.firstAvailable))[0];
  if(memory)additional.unshift({id:'memory',title:t('Самая ранняя дата в этих диалогах','The earliest date in these conversations'),
    value:d(memory.firstAvailable),copy:memory.name||t('Личная переписка','A direct chat'),note:t('Дата первого доступного сообщения','Date of the first available message'),
    layout:'hero',skin:'sky',sensitive:'people'});
  if(s.more.stories&&s.more.stories>0)additional.push({id:'published',title:t('Твой год в историях','Your year in stories'),
    value:s.more.stories,copy:t('Историй сохранилось в экспорте аккаунта','Stories present in your account export'),layout:'number',skin:'mint'});
  if(s.more.stickers[0])additional.push({id:'sticker',title:t('Стикер, который повторялся','Your recurring sticker'),
    value:s.more.stickers[0][0],copy:t('Чаще всего встречалась эта эмодзи-метка стикера','Most common exported sticker emoji'),chart:s.more.stickers.slice(0,7),
    layout:'words',skin:'peach'});
  const bestWeek=Math.max(...s.weekday), yourHalf=s.halves.map(h=>n(h.sent));
  const style=s.sent===0
    ? [t('Тихий год','Quiet year'),t('В выбранном экспорте за период нет отправленных сообщений, подтверждённых твоим ID.','No sent messages attributed to your ID in this period.')]
    : s.night/s.sent>=.3
      ? [t('Ночной собеседник','Night owl'),t('Не менее 30% твоих сообщений попали в ночной интервал.','At least 30% of your messages fell inside your night window.')]
      : s.voice.count/s.sent>=.12
        ? [t('Мастер голосовых','Voice note regular'),t('Голосовые составили не менее 12% отправленных сообщений.','Voice notes made up at least 12% of your sent messages.')]
        : s.sent>=1000
          ? [t('Генератор сообщений','Conversation engine'),t('Ты отправил как минимум 1 000 сообщений за выбранный период.','You sent at least 1,000 messages in the selected period.')]
          : [t('Автор коротких историй','Everyday storyteller'),t('Были отправленные сообщения. Пороги других категорий не достигнуты.','You sent messages and fell below the thresholds for the other categories.')];
  const global: (Story|false|0|undefined)[] = [
    {id:'intro', title:t('Твой год в Telegram','Your year on Telegram'),value:titlePeriod,copy:s.owner||undefined,note:safePeriod,layout:'hero',sensitive:'owner'},
    {id:'sent',title:t('Сколько ты написал','How much you wrote'),value:s.sent,copy:t('Отправлено по данным выбранного экспорта','Messages you sent in the selected export'),layout:'number',skin:'violet'},
    {id:'received',title:t('Тебе тоже писали','They wrote back'),value:s.received,copy:t('Входящие в личных переписках','Incoming in direct chats'),facts:[[t('Сообщения других участников групп','Messages by others in groups'),groupKnown?n(s.groupOthers):t('Недостаточно данных','Insufficient data')],[t('Без известного отправителя','With no identified sender'),n(s.unknown)]],layout:'split',skin:'mint'},
    {id:'social',title:t('Твоя социальная жизнь','Your social orbit'),value:s.chats.length,copy:t('Активные чаты в выбранном экспорте','Active chats in the selected export'),layout:'orbit',chart:Object.entries(s.categories).map(([k,v])=>[kindName(k as ChatStats['kind'],t),v]),skin:'sky'},
    lead&&{id:'person',title:t('Твой человек года','Your person of the year'),value:lead.name||t('Личная переписка','Direct chat'),copy:t('Лидер по сумме сообщений с известными отправителями','Highest two-way count of messages with known senders'),facts:[[t('Отправил','Sent'),n(lead.sent)],[t('Получил','Received'),n(lead.other)],[t('Активные дни','Active days'),n(lead.active)]],layout:'split',skin:'peach',sensitive:'people'},
    lead&&{id:'top',title:t('Ближайшая орбита','Your inner circle'),copy:t('Топ-5 по объёму личного общения','Top five by direct message volume'),chart:s.people.slice(0,5).map(c=>[c.name||t('Личная переписка','Direct chat'),c.sent+c.other]),
      facts:s.people.slice(0,5).map(c=>[c.name||t('Личная переписка','Direct chat'),p(c.sent+c.other,s.received+s.people.reduce((a,x)=>a+x.sent,0))] as [string,string]),layout:'list',skin:'rose',sensitive:'people'},
    group&&{id:'group',title:t('Главный чат года','Group chat of the year'),value:group.name||t('Группа','Group'),copy:t('Группа, в которой ты написал больше всего','The group you wrote in most'),facts:[[t('Твои сообщения','You sent'),n(group.sent)],[t('Записи других участников','Observed entries by other members'),group.other&&!s.query.ownerOnly?n(group.other):'—']],layout:'split',skin:'sky',sensitive:'chats'},
    s.bestMonth?{id:'month',title:t('Твой самый активный месяц','Your busiest month'),value:monthLabel(s.bestMonth[0],lang),copy:n(s.bestMonth[1])+t(' отправлено',' sent'),chart:months(s.months),layout:'bars',skin:'sky'}:false,
    s.bestDay?{id:'day',title:t('Самый безумный день','Your busiest day'),value:s.bestDay[1],copy:d(s.bestDay[0]),layout:'number',skin:'peach'}:false,
    s.sent&&{id:'hour',title:t('Когда ты появляешься','When you show up'),value:String(s.hour.indexOf(Math.max(...s.hour))).padStart(2,'0')+':00',copy:s.query.zone,chart:s.hour.map((v,i)=>[String(i).padStart(2,'0'),v]),layout:'orbit',skin:'violet'},
    s.sent&&{id:'night',title:t('Ночные переписки','Late-night conversations'),value:p(s.night,s.sent),copy:n(s.night)+t(' в ночном интервале',' in your night window'),note:s.query.nightStart+':00 → '+s.query.nightEnd+':00 · '+s.query.zone,layout:'number',skin:'sky'},
    s.sent&&{id:'weekday',title:t('Любимый день недели','Favorite day of the week'),value:weekdays(t)[s.weekday.indexOf(bestWeek)],copy:n(bestWeek)+t(' отправлено в этот день недели',' sent on this weekday'),chart:s.weekday.map((v,i)=>[weekdays(t)[i],v]),layout:'bars',skin:'mint'},
    s.sent&&{id:'streak',title:t('Год без перерыва','On a roll'),value:s.streak,copy:t('Максимум дней подряд с отправленными сообщениями','Longest run of days with sent messages'),facts:[[t('Всего активных дней','Total days active'),n(s.active)]],layout:'split',skin:'rose'},
    s.sent&&{id:'calendar',title:t('Следы твоих разговоров','A year of conversations'),copy:t('Каждый квадрат — день. Чем ярче, тем больше сообщений.','Each square is a day. Brighter means more messages.'),layout:'calendar',skin:'violet'},
    s.voice.count&&{id:'voice',title:t('Твои голосовые','Your voice notes'),value:s.voice.count,copy:t('Голосовых сообщений отправлено','Voice notes sent'),facts:durationFacts(s.voice,t,lang),layout:'split',skin:'mint'},
    s.video.count&&{id:'round',title:t('Твои кружочки','Your video notes'),value:s.video.count,copy:t('Видеосообщений отправлено','Video notes sent'),facts:durationFacts(s.video,t,lang),layout:'orbit',skin:'peach'},
    s.media.length&&{id:'media',title:t('Медиа года','Media of the year'),chart:s.media.map(([k,v])=>[mediaName(k,t),v]),layout:'list',skin:'sky'},
    s.emoji.length&&{id:'emoji',title:t('Твой любимый эмодзи','Your favorite emoji'),value:s.emoji[0][0],copy:t('В твоих сообщениях — ','In your messages — ')+n(s.emoji[0][1]),chart:s.emoji.slice(0,8),layout:'words',skin:'peach'},
    s.words.length&&{id:'words',title:t('Словарь года','Your vocabulary'),chart:s.words.slice(0,13),copy:t('Точные формы слов с учётом стоп-списка','Exact word forms after stop-word filtering'),layout:'words',skin:'mint',sensitive:'words'},
    s.query.profanity&&{id:'profanity',title:t('Без цензуры','Unfiltered'),value:Object.values(s.profanityMonths).reduce((a,v)=>a+v,0),copy:t('Совпадения с ограниченным словарём, включая слова вне контекста','Matches with a limited dictionary, irrespective of context'),
      chart:months(s.profanityMonths),facts:s.profanity.slice(0,5).map(([w,v])=>[w,n(v)]),layout:'bars',skin:'rose',sensitive:'explicit'},
    s.textCount&&{id:'volume',title:t('Сколько всего ты написал','The size of your story'),value:s.wordCount,copy:t('Слов вместе с подписями к медиа','Words, including media captions'),facts:[[t('Символов','Characters'),n(s.characters)],[t('Средняя длина','Average length'),n(s.characters/s.textCount)]],layout:'split',skin:'sky'},
    s.longest?{id:'longest',title:t('Самое длинное сообщение','Your longest message'),value:s.longest.characters,copy:t('Символов в одном сообщении','Characters in a single message'),facts:[[t('Слова','Words'),n(s.longest.words)],[t('Дата','Date'),d(s.longest.day)]],layout:'split',skin:'violet'}:false,
    s.reply.mine.count&&{id:'reply',title:t('Скорость ответа','Time to reply'),value:seconds(s.reply.mine.median,t),copy:t('Медиана интервалов между репликами, оценка','Median time between turns, estimated'),facts:[['P90',seconds(s.reply.mine.p90,t)],[t('Наблюдения','Observations'),n(s.reply.mine.count)],[t('Явные ответы','Explicit replies'),n(s.reply.mine.explicit)]],layout:'split',skin:'mint'},
    (s.starts[0]+s.starts[1]>0)&&{id:'starts',title:t('Кто начинает разговор','Who starts the conversation'),copy:t('После паузы от ','After a gap of at least ')+n(s.query.pauseHours)+t(' ч',' hr'),chart:[[t('Ты','You'),s.starts[0]],[t('Собеседники','Other people'),s.starts[1]]],layout:'bars',skin:'rose'},
    s.calls.count&&{id:'calls',title:t('Год на созвонах','A year on the phone'),value:s.calls.count,copy:t('Записи состоявшихся звонков','Recorded completed calls'),facts:durationFacts(s.calls,t,lang),layout:'split',skin:'sky'},
    s.sent&&{id:'change',title:t('Как изменилось общение','How your conversations changed'),copy:t('Первая половина периода → вторая','First half of the period → second half'),facts:[[t('Отправлено','Sent'),yourHalf.join(' → ')],[t('Активные дни','Active days'),s.halves.map(h=>n(h.active)).join(' → ')],[t('Личные чаты','Direct chats'),s.halves.map(h=>n(h.people)).join(' → ')],[t('Голосовые','Voice notes'),s.halves.map(h=>n(h.voice)).join(' → ')]],layout:'split',skin:'violet'},
    {id:'style',title:t('Твой стиль общения','Your conversation style'),value:style[0],copy:style[1],note:t('Развлекательная категория','A category just for fun'),layout:'hero',skin:'rose'},
    s.sent&&{id:'records',title:t('Твои маленькие рекорды','Your personal records'),facts:[[t('За один день','In a single day'),n(s.bestDay![1])],[t('В одном месяце','In a single month'),n(s.bestMonth![1])],[t('Дней подряд','Days in a row'),n(s.streak)]],layout:'split',skin:'peach'},
    ...additional.slice(0,5),
    wins.length&&{id:'wins',title:t('Твои достижения','Milestones unlocked'),facts:wins,layout:'split',skin:'mint'},
    {id:'finish',title:t('Вот таким был твой год','That was your year'),copy:safePeriod,facts:[[t('Отправлено','Sent'),n(s.sent)],[t('Получено лично','Direct received'),n(s.received)],[t('Активные дни','Active days'),n(s.active)],[t('Личные чаты','Direct chats'),n(s.people.length)]],layout:'finish',skin:'violet'},
  ];
  const buddy=s.query.only&&s.people.find(c=>c.key===s.query.only);
  if(!buddy) {
    const all=global.filter(Boolean) as Story[];
    const opening=['intro','sent','received','month','day','hour','night','weekday','streak','calendar','social','top','person','group'];
    const priority=new Map(opening.map((id,i)=>[id,i]));
    return all.sort((a,b)=>(priority.get(a.id)??opening.length)-(priority.get(b.id)??opening.length));
  }
  const both=buddy.sent+buddy.other;
  const yours=t('Ты','You'), theirs=t('Собеседник','Other person');
  const duet: (Story|false|null|0)[]=[
    {id:'duet',title:t('Ваша общая орбита','Your shared orbit'),value:buddy.name||t('Вдвоём','The two of you'),copy:demo?t('Вымышленная переписка','Fictional chat'):safePeriod,layout:'hero',skin:'mint',sensitive:'people'},
    {id:'balance',title:t('Сколько вы написали','Between the two of you'),value:both+buddy.unknown,copy:t('Записей в этом диалоге','Messages in this chat'),chart:[[yours,buddy.sent],[theirs,buddy.other]],
      facts:[[yours,p(buddy.sent,both)],[theirs,p(buddy.other,both)],[t('Без автора','Unknown sender'),n(buddy.unknown)]],layout:'orbit',skin:'mint'},
    {id:'together',title:t('Ваше время на связи','All the days you talked'),value:buddy.active,
      copy:t('Активных дней на двоих','Shared active days'),facts:[[t('Первое доступное','First available'),d(buddy.first)],[t('Максимальная серия','Longest streak'),n(buddy.streak)],[t('Самый активный день','Busiest day'),d(buddy.best?.[0]??'')],[t('Пиковая неделя с','Peak week starting'),d(buddy.bestWeek?.[0]??'')]],layout:'split',skin:'peach'},
    {id:'duet-flow',title:t('Ваш ритм','Your shared rhythm'),value:monthLabel(Object.entries(buddy.months).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0][0],lang),chart:months(buddy.months),layout:'bars',skin:'sky'},
    buddy.mine.concat(buddy.theirs).some(x=>x.count>0)&&{id:'duet-media',title:t('Голоса и кружочки','Voices and video notes'),
      facts:[[yours,t('Голосовые ','Voice notes ')+n(buddy.mine[0].count)+' · '+t('кружочки ','video notes ')+n(buddy.mine[1].count)],[theirs,t('Голосовые ','Voice notes ')+n(buddy.theirs[0].count)+' · '+t('кружочки ','video notes ')+n(buddy.theirs[1].count)]],layout:'split',skin:'violet'},
    (buddy.emoji.length+buddy.theirEmoji.length>0)&&{id:'duet-emoji',title:t('Ваши эмодзи','Your emoji signatures'),facts:[[yours,buddy.emoji.slice(0,5).map(([e,v])=>e+' '+n(v)).join('  ')||'—'],[theirs,buddy.theirEmoji.slice(0,5).map(([e,v])=>e+' '+n(v)).join('  ')||'—']],layout:'split',skin:'peach'},
    (buddy.words.length+buddy.theirWords.length>0)&&{id:'duet-words',title:t('Слова вашего диалога','The words you both use'),facts:[[yours,buddy.words.slice(0,5).map(([w,v])=>w+' '+n(v)).join(' · ')||'—'],[theirs,buddy.theirWords.slice(0,5).map(([w,v])=>w+' '+n(v)).join(' · ')||'—']],layout:'split',skin:'rose',sensitive:'words'},
    (buddy.reply.mine.count+buddy.reply.theirs.count>0)&&{id:'duet-reply',title:t('Между репликами','Between turns'),copy:t('Медианы по наблюдаемым парам','Medians of eligible message pairs'),facts:[[yours,seconds(buddy.reply.mine.median,t)+' · n='+n(buddy.reply.mine.count)],[theirs,seconds(buddy.reply.theirs.median,t)+' · n='+n(buddy.reply.theirs.count)]],layout:'split',skin:'sky'},
    (buddy.starts[0]+buddy.starts[1]>0)&&{id:'duet-starts',title:t('Кто первым пишет после паузы','Who writes first after a break'),chart:[[yours,buddy.starts[0]],[theirs,buddy.starts[1]]],layout:'bars',skin:'rose',copy:n(s.query.pauseHours)+t(' ч паузы и более',' hr gap or more')},
    buddy.calls.count&&{id:'duet-calls',title:t('Ваши звонки','Your calls'),value:buddy.calls.count,facts:durationFacts(buddy.calls,t,lang),layout:'split',skin:'mint'},
    {id:'duet-finish',title:t('Год, который вы разделили','The year you shared'),value:both+buddy.unknown,copy:safePeriod,
      facts:achievements(s,t,buddy).concat([[t('Общие активные дни','Shared active days'),n(buddy.active)]]),layout:'finish',skin:'mint'},
  ];
  return duet.filter(Boolean) as Story[];
}
