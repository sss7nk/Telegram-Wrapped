import type { Chat, Kind, Row, RowExtra } from './model.ts';
export const object = (value: unknown): Record<string,unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string,unknown> : null;
export const str = (v: unknown) => typeof v === 'string' ? v : '';
export function integer(v: unknown) {
  if (typeof v === 'string' && !/^-?\d+$/.test(v) || typeof v !== 'number' && typeof v !== 'string') return null;
  const n = Number(v);
  return Number.isSafeInteger(n) ? String(n) : null;
}
export function senderId(v: unknown) {
  const name = str(v);
  if (/^(user|channel|chat|group)\d+$/.test(name)) {
    const [, scope, n] = /^(\D+)(\d+)$/.exec(name)!;
    const id = integer(n);
    return id !== null ? scope + id : null;
  }
  const id = integer(v);
  return id === null ? null : 'user' + id;
}
export function kindOf(type: string): Kind {
  if (type === 'personal_chat' || type === 'private_chat') return 'personal';
  if (type === 'bot_chat') return 'bot';
  if (type === 'saved_messages') return 'saved';
  if (type.endsWith('group')) return 'group';
  if (type.endsWith('channel')) return 'channel';
  return 'other';
}
export function categoryOf(type:string,kind:Kind):Chat['scope'] {
  if(kind==='group')return type.startsWith('public_')?'publicGroup':'privateGroup';
  if(kind==='channel')return type.startsWith('public_')?'publicChannel':'privateChannel';
  return kind;
}
export function peerScope(type: string) {
  if (['bot_chat','personal_chat','private_chat','saved_messages'].includes(type)) return 'user';
  if (type === 'private_group' || type === 'public_group') return 'chat';
  if (type.endsWith('supergroup') || type.endsWith('channel')) return 'channel';
  return 'type:' + type;
}
export function flatText(v: unknown): string {
  if (typeof v === 'string') return v;
  if (!Array.isArray(v)) return '';
  return v.map(part => typeof part === 'string' ? part : str(object(part)?.text)).join('');
}
export function dateOf(m: Record<string,unknown>): [number,boolean] {
  const raw = integer(m.date_unixtime);
  if (raw !== null && Math.abs(Number(raw)*1000) <= 8.64e15) return [Number(raw)*1000,false];
  const date = str(m.date);
  const pattern = /^(\d{4}-\d\d-\d\d)T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(Z|[+-]\d\d:\d\d)?$/;
  const match = pattern.exec(date);
  if (!match) return [NaN,false];
  const sanity = new Date(match[1] + 'T00:00:00Z');
  if (!Number.isFinite(sanity.valueOf()) || sanity.toISOString().slice(0,10) !== match[1]) return [NaN,false];
  return [Date.parse(date + (match[2] ? '' : 'Z')), !match[2]];
}
const mediaAliases: Record<string,string> = {
  voice_message:'voice', video_message:'round', video_file:'video', audio_file:'audio',
  animation:'gif', sticker:'sticker', photo:'photo', document:'file', file:'file',
};
function mediaOf(m: Record<string,unknown>) {
  const type = str(m.media_type);
  if (type) return Object.hasOwn(mediaAliases,type) ? mediaAliases[type] : 'other';
  if (str(m.photo) || m.photo_skip_reason) return 'photo';
  if (m.poll) return 'poll';
  if (m.contact_information || m.contact_vcard) return 'contact';
  if (m.location_information || m.place_name) return 'location';
  return str(m.file) || m.file_skip_reason || str(m.file_name) ? 'file' : '';
}
const urlPattern=/https?:\/\/[^\s<>"'\u0000-\u0020]+/giu;
function domain(value:string):string|null {
  try {
    const url=new URL(value.replace(/[.,!?;:)\]]+$/g,''));
    if(url.protocol!=='https:'&&url.protocol!=='http:')return null;
    return url.hostname.includes('.') && !/^[\d.]+$/.test(url.hostname)?url.hostname.replace(/^www\./,''):'';
  }catch{return null;}
}
function linkDomains(m:Record<string,unknown>,text:string) {
  const items=Array.isArray(m.text_entities)&&m.text_entities.length?m.text_entities:Array.isArray(m.text)?m.text:[];
  let domains:string[]|undefined;
  const add=(value:string)=>{
    const hostname=domain(value);
    if(hostname!==null){domains??=[];domains.push(hostname);}
  };
  if(items.length) {
    for(const entry of items){
      const o=object(entry);
      if(o?.type==='link'||o?.type==='text_link'){
        let href=str(o.href)||str(o.url)||str(o.text);
        if(href && !/^[a-z][a-z\d+.-]*:/i.test(href) && /^[^\s.@]+\.[^\s]+$/u.test(href))href='https://'+href;
        if(href)add(href);
      }else if(!o||o.type==='plain') for(const hit of (str(entry)||str(o?.text)).matchAll(urlPattern))add(hit[0]);
    }
  }else if(/https?:\/\//i.test(text))for(const hit of text.matchAll(urlPattern))add(hit[0]);
  return domains;
}
function extras(m:Record<string,unknown>,media:string,text:string):RowExtra|undefined {
  const forwarded=!!(m.forwarded_from||m.forwarded_from_id);
  const edited=!!(m.edited||m.edited_unixtime);
  const sticker=media==='sticker'?str(m.sticker_emoji):'';
  const music=media==='audio'&&!!(m.performer||m.title);
  const domains=linkDomains(m,text);
  const reactions=Array.isArray(m.reactions)?m.reactions.flatMap(entry=>{
    const row=object(entry), key=str(row?.emoji)||str(row?.emoticon);
    const count=integer(row?.count);
    if(count===null||Number(count)<0)return [];
    return [[key|| (row?.type==='custom_emoji'?'custom':'other'),Number(count)] as [string,number]];
  }):undefined;
  if(!forwarded&&!edited&&!sticker&&!music&&!domains&&!reactions)return undefined;
  const when=edited?dateOf({date_unixtime:m.edited_unixtime,date:m.edited})[0]:NaN;
  return {forwarded:forwarded?true:undefined,edited:edited?(Number.isFinite(when)?when:0):undefined,
    sticker:sticker||undefined,music:music?true:undefined,domains,reactions};
}
export function normalize(m: Record<string,unknown>): Row {
  const [time,wall] = dateOf(m);
  const type = str(m.type);
  const service = type === 'service' || !!m.action || (!!type && type !== 'message');
  const media = service ? '' : mediaOf(m);
  const duration = integer(m.duration_seconds);
  const seconds = duration !== null && Number(duration) > 0 ? Number(duration) : null;
  const reason = str(m.discard_reason);
  const call = m.action === 'phone_call' && seconds !== null && (!reason || reason === 'hangup' || reason === 'disconnect');
  const text=service?'':flatText(m.text)||flatText(m.text_entities);
  const extra:RowExtra|undefined=service?(m.action==='phone_call'&&!call?{unconfirmedCall:true}:undefined):extras(m,media,text);
  return {
    id: integer(m.id), sender: senderId(service ? m.actor_id ?? m.from_id : m.from_id),
    time, wall, media, reply: integer(m.reply_to_message_id),
    duration: seconds,
    call, service, text, extra,
  };
}
