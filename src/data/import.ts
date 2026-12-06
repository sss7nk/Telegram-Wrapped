import { JSONParser, TokenType } from '@streamparser/json';
import type { Chat, Dataset, ProfileStory, Progress, Quality, Row } from './model.ts';
import { categoryOf, dateOf, integer, kindOf, normalize, object, peerScope, senderId, str } from './normalize.ts';
import type { ImportInput } from '../platform/types.ts';
import { attachmentKind, attachmentPath, resolveAttachments } from './media.ts';
import type { AttachmentReference, FolderMedia } from './media.ts';

type Staged = { type: string; identity: string | null; name: string; rows: Row[] };
const fields=['id','name','type','messages.*'];
const profileFields=['user_id','first_name','last_name'];
const sections=['chats','left_chats'];
const auxiliary=['contacts','frequent_contacts','sessions','web_sessions','profile_pictures','other_data'];
const paths=[...profileFields.map(x=>'$.personal_information.'+x),'$.stories.*',...fields.map(f=>'$.'+f),
  ...sections.flatMap(s=>fields.map(f=>'$.'+s+'.list.*.'+f))];
const blank=():Staged=>({type:'',identity:null,name:'',rows:[]});
type Code='empty'|'invalid'|'unsupported'|'html'|'account';
export class ImportError extends Error {
  readonly code:Code;
  readonly file:string;
  constructor(code:Code,file=''){super(code);this.code=code;this.file=file;}
}
const qualityRecord=():Quality=>({files:0,records:0,duplicates:0,rejected:0,service:0,unknown:0,badDates:0,wallDates:0,missingDuration:0,missedCalls:0,missingIds:0});
function dimension(value:unknown){
  const parsed=Number(integer(value));
  return parsed>0?parsed:undefined;
}

function combineRows(old:Row, recent:Row):Row {
  const x=old.extra,y=recent.extra;
  const newerEdit=y?.edited!==undefined && (x?.edited===undefined||y.edited>=x.edited);
  const preferred=recent.text&&(newerEdit||!old.text)?recent:old;
  const fromColor=y?.reactions?.length?y.reactions:x?.reactions??y?.reactions;
  const edited=x?.edited===undefined?y?.edited:y?.edited===undefined?x.edited:Math.max(x.edited,y.edited);
  const extra=x||y?{...x,...y,edited,forwarded:x?.forwarded||y?.forwarded,sticker:y?.sticker||x?.sticker,
    music:x?.music||y?.music,domains:preferred.extra?.domains??y?.domains??x?.domains,reactions:fromColor,
    attachment:y?.attachment??x?.attachment}:undefined;
  const date=old.wall&&!recent.wall?recent:old;
  return {...old,time:date.time,wall:date.wall,sender:recent.sender??old.sender,text:preferred.text,
    media:(!recent.media||recent.media==='other'||recent.media==='file'&&old.media)?old.media||recent.media:recent.media,
    duration:recent.duration??old.duration,reply:recent.reply??old.reply,call:old.call||recent.call,extra};
}
function dedup(rows:Row[],quality:Quality) {
  const seen=new Map<string,number>();
  let write=0;
  for(const row of rows) {
    if(row.id!==null) {
      const prior=seen.get(row.id);
      if(prior!==undefined){quality.duplicates++;rows[prior]=combineRows(rows[prior],row);continue;}
      seen.set(row.id,write);
    }
    rows[write++]=row;
  }
  rows.length=write;
  rows.sort((a,b)=>a.time-b.time);
}
function profileSnapshot(old:ProfileStory[]|null,newer:ProfileStory[]|null) {
  if(!old)return newer;
  return newer&&newer.length>=old.length?newer:old;
}
function finish(chats:Dataset['chats'],quality:Quality,owner:string|null,participants:Dataset['catalog']['participants'],stories:Dataset['stories']):Dataset {
  let first=Infinity,last=-Infinity,firstUtc=Infinity,lastUtc=-Infinity,firstWall=Infinity,lastWall=-Infinity;
  const years=new Set<number>(), fixedYears=new Set<number>(), boundaryTimes=new Set<number>();
  const margins=new Map<number,[number,number]>();
  const margin=15*3600e3;
  for(const {rows,info} of chats.values()){
    for(const row of rows) {
      if(row.id===null||info.key.startsWith('file:'))quality.missingIds++;
      if(row.wall)quality.wallDates++;
      if(row.service&&!row.call) {
        quality.service++;
        if(row.extra?.unconfirmedCall)quality.missedCalls++;
        continue;
      }
      if(!row.sender&&!row.service)quality.unknown++;
      if((row.media==='voice'||row.media==='round')&&row.duration===null)quality.missingDuration++;
      first=Math.min(first,row.time);last=Math.max(last,row.time);
      if(row.wall){firstWall=Math.min(firstWall,row.time);lastWall=Math.max(lastWall,row.time);}
      else{firstUtc=Math.min(firstUtc,row.time);lastUtc=Math.max(lastUtc,row.time);}
      if(row.service)continue;
      const year=new Date(row.time).getUTCFullYear();
      if(year<1900||year>2100)continue;
      years.add(year);
      if(row.wall){fixedYears.add(year);continue;}
      let span=margins.get(year);
      if(!span){span=[Date.UTC(year,0,1)+margin,Date.UTC(year+1,0,1)-margin];margins.set(year,span);}
      if(row.time>=span[0]&&row.time<span[1])fixedYears.add(year);
      else boundaryTimes.add(Math.floor(row.time/60000)*60000);
    }
  }
  const clean=(n:number)=>Number.isFinite(n)?n:null;
  return {chats,stories,catalog:{owner,participants:participants.sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id)),
    chats:[...chats.values()].map(({info})=>info),quality,years:[...years].sort((a,b)=>b-a),fixedYears:[...fixedYears],boundaryTimes:[...boundaryTimes],
    extrema:[clean(firstUtc),clean(lastUtc),clean(firstWall),clean(lastWall)],first:clean(first),last:clean(last)}};
}
export function mergeExports(previous:Dataset,incoming:Dataset,confirmedOwner?:string):Dataset {
  const expected=previous.catalog.owner||confirmedOwner;
  if(expected&&incoming.catalog.owner&&expected!==incoming.catalog.owner)throw new ImportError('account');
  const owner=previous.catalog.owner??incoming.catalog.owner??null;
  const names=new Map(previous.catalog.participants.map(p=>[p.id,p]));
  for(const label of incoming.catalog.participants)if(label.name!==label.id||!names.has(label.id))names.set(label.id,label);
  const quality=qualityRecord();
  for(const key of ['files','records','duplicates','rejected','badDates'] as const) {
    quality[key]=previous.catalog.quality[key]+incoming.catalog.quality[key];
  }
  const chats=new Map(previous.chats);
  for(const [key,newChat] of incoming.chats) {
    const oldChat=chats.get(key);
    if(!oldChat){chats.set(key,newChat);continue;}
    const rows=oldChat.rows.concat(newChat.rows);
    dedup(rows,quality);
    // A chat can appear as left in an older snapshot and active in a newer one.
    chats.set(key,{rows,info:{...newChat.info,name:newChat.info.name||oldChat.info.name}});
  }
  return finish(chats,quality,owner,[...names.values()],profileSnapshot(previous.stories,incoming.stories));
}
function isNative(file:ImportInput):file is Exclude<ImportInput,File>{return 'token' in file;}
async function fileStream(file:ImportInput) {
  if(!isNative(file))return file.stream();
  const response=await fetch('wrapped://app/__export/'+file.token,{cache:'no-store'});
  if(!response.ok||!response.body)throw new Error();
  return response.body;
}
export async function readExports(files: readonly ImportInput[], report:(p:Progress)=>void=()=>{}, signal?:AbortSignal, folder?:FolderMedia):Promise<Dataset> {
  const chats:Dataset['chats']=new Map(), names=new Map<string,string>();
  const owners=new Set<string>(), quality=qualityRecord();
  let stories:Dataset['stories']=null;
  let bytes=0;
  const total=files.reduce((sum,file)=>sum+file.size,0);
  const scope=crypto.randomUUID();
  const localMedia=new Map(folder?.attachments.map(({path,file})=>[path,file]));
  for(const [index,file] of files.entries()) {
    signal?.throwIfAborted();
    if(/\.html?$/i.test(file.name))throw new ImportError('html',file.name);
    if(!file.size)throw new ImportError('empty',file.name);
    const staged=new Map<string,Staged>(), frame:string[]=[];
    const attachments=new Map<string,AttachmentReference[]>();
    const exportPath=folder?.exportPaths[index]??'';
    const hasMedia='token' in file?file.media:localMedia.size>0&&!!exportPath;
    const profile:Record<string,unknown>={};
    const profileStories:ProfileStory[]=[];
    let rootChat=false,hasStories=false,lastString='',previous=-1,recognized=false;
    const parser=new JSONParser({paths,keepStack:false,stringBufferSize:16384});
    parser.onToken=({token,value})=>{
      if(token===TokenType.COLON&&lastString==='__proto__')throw new Error();
      const depth=frame.length, property=previous===TokenType.COLON?lastString:'';
      const chatMessages=property==='messages'&&(depth===1||depth===4&&sections.includes(frame[1])&&frame[2]==='list');
      const list=property==='list'&&depth===2&&sections.includes(frame[1]);
      if(chatMessages||list||depth===1&&property==='stories') {
        if(token!==TokenType.LEFT_BRACKET)throw new Error();
        recognized=true;
        if(depth===1&&chatMessages)rootChat=true;
        if(depth===1&&property==='stories')hasStories=true;
      }
      if(depth===1&&(property==='personal_information'||auxiliary.includes(property))&&
        (token===TokenType.LEFT_BRACE||token===TokenType.LEFT_BRACKET))recognized=true;
      if(token===TokenType.LEFT_BRACE||token===TokenType.LEFT_BRACKET){
        if(depth>=128)throw new Error();
        frame.push(property);
      }else if(token===TokenType.RIGHT_BRACE||token===TokenType.RIGHT_BRACKET)frame.pop();
      if(token===TokenType.STRING)lastString=String(value);
      previous=token;
    };
    parser.onValue=({value,key,stack})=>{
      if(stack[1]?.key==='personal_information'){
        if(typeof key==='string')profile[key]=value;
        return;
      }
      if(stack[1]?.key==='stories'){
        const data=object(value);
        if(data){
          const [time,wall]=dateOf(data);
          if(Number.isFinite(time))profileStories.push({time,wall});
        }
        return;
      }
      const root=stack.length<4;
      const location=root?'root':[stack[1].key,stack[3].key].join('/');
      let chat=staged.get(location);
      if(!chat){chat=blank();staged.set(location,chat);}
      if(key==='name')chat.name=str(value);
      else if(key==='id')chat.identity=integer(value);
      else if(key==='type')chat.type=str(value);
      else {
        quality.records++;
        const raw=object(value);
        if(!raw){quality.rejected++;return;}
        const row=normalize(raw);
        if(!Number.isFinite(row.time)){quality.badDates++;return;}
        chat.rows.push(row);
        if(hasMedia&&row.media){
          const path=(row.media==='photo'?attachmentPath(raw.photo):undefined)??attachmentPath(raw.file);
          const kind=path?attachmentKind(row.media,path):undefined;
          if(path&&kind){
            const item={row,kind,thumbnail:attachmentPath(raw.thumbnail),width:dimension(raw.width),height:dimension(raw.height)};
            const existing=attachments.get(path);
            if(existing)existing.push(item);
            else attachments.set(path,[item]);
          }
        }
        if(row.sender){
          const label=str(row.service?raw.actor??raw.from:raw.from);
          if(label||!names.has(row.sender))names.set(row.sender,label||row.sender);
        }
      }
    };
    const decoder=new TextDecoder('utf-8',{fatal:true});
    let reader:ReadableStreamDefaultReader<Uint8Array>|undefined;
    try{
      report({phase:'read',fraction:bytes/total,count:quality.records});
      reader=(await fileStream(file)).getReader();
      let lastReport=performance.now(), initial=true;
      while(true){
        signal?.throwIfAborted();
        const {done,value}=await reader.read();
        if(done)break;
        const chunk=decoder.decode(value,{stream:true});
        if(initial&&chunk.trimStart().length) {
          initial=false;
          if(chunk.trimStart().startsWith('<'))throw new ImportError('html',file.name);
        }
        parser.write(chunk);
        bytes+=value.byteLength;
        if(performance.now()-lastReport>75){
          report({phase:'read',fraction:bytes/total,count:quality.records});
          lastReport=performance.now();
        }
      }
      const tail=decoder.decode();
      if(tail)parser.write(tail);
      if(!parser.isEnded)parser.end();
    }catch(error){
      await reader?.cancel().catch(()=>{});
      if(signal?.aborted)throw signal.reason;
      if(error instanceof ImportError)throw error;
      throw new ImportError('invalid',file.name);
    }finally{reader?.releaseLock();}
    report({phase:'validate',count:quality.records});
    if(!recognized)throw new ImportError('unsupported',file.name);
    const owner=senderId(profile.user_id);
    if(owner?.startsWith('user')){
      owners.add(owner);
      if(owners.size>1)throw new ImportError('account',file.name);
      const label=[str(profile.first_name),str(profile.last_name)].filter(Boolean).join(' ');
      if(label)names.set(owner,label);
    }
    if(hasStories)stories=profileSnapshot(stories,profileStories);
    if(attachments.size){
      report({phase:'media',count:attachments.size});
      await resolveAttachments(attachments,file,exportPath,localMedia,scope+':'+index,signal);
    }
    quality.files++;
    if(rootChat&&!staged.has('root'))staged.set('root',blank());
    for(const [location,stage] of staged){
      if(location==='root'&&!rootChat)continue;
      const key=stage.identity===null||!stage.type?'file:'+scope+':'+index+':'+location:peerScope(stage.type)+':'+stage.identity;
      const kind=kindOf(stage.type);
      const info:Chat={key,name:stage.name,kind,type:stage.type,scope:categoryOf(stage.type,kind),left:location.startsWith('left_chats/')};
      const found=chats.get(key);
      if(found){
        for(const row of stage.rows)found.rows.push(row);
        if(info.name)found.info.name=info.name;
        found.info.left&&=info.left;
      }else chats.set(key,{info,rows:stage.rows});
    }
  }
  report({phase:'people',count:quality.records});
  const owner=[...owners][0]??null;
  if(owner&&!names.has(owner))names.set(owner,owner);
  report({phase:'messages',count:quality.records});
  for(const {rows} of chats.values())dedup(rows,quality);
  return finish(chats,quality,owner,[...names].map(([id,name])=>({id,name})),stories);
}
