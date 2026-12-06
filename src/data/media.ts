import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import type { Row } from './model.ts';
import type { ImportInput } from '../platform/types.ts';

export const attachmentMime={gif:'image/gif',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',
  avif:'image/avif',bmp:'image/bmp',mp4:'video/mp4',m4v:'video/mp4',mov:'video/quicktime',webm:'video/webm',
  ogg:'audio/ogg',oga:'audio/ogg',opus:'audio/ogg',mp3:'audio/mpeg',m4a:'audio/mp4',aac:'audio/aac',
  wav:'audio/wav',flac:'audio/flac',tgs:'application/gzip'} as const;
export type AttachmentFormat = keyof typeof attachmentMime;
export const attachmentKinds=['photo','gif','sticker','voice','round','video','audio'] as const;
export type AttachmentKind=typeof attachmentKinds[number];
export type AttachmentSource = {format:AttachmentFormat; file:File}|{format:AttachmentFormat; url:string};
export type Attachment = {key:string; hash?:string; kind:AttachmentKind; source:AttachmentSource; thumbnail?:AttachmentSource;
  bytes:number;width?:number;height?:number};
export type AttachmentRank = Attachment & {count:number; sent:number; received:number; emoji?:string;
  duration:number|null; shortest:number|null; day:string; chat:string};
export type FolderMedia = {exportPaths:string[]; attachments:{path:string;file:File}[]};
export type AttachmentReference={row:Row;kind:AttachmentKind;thumbnail?:string;width?:number;height?:number};
export const MAX_ATTACHMENT_BYTES=64*1024*1024;

function formatOf(path:string) {
  const ext=path.slice(path.lastIndexOf('.')+1).toLowerCase();
  return Object.hasOwn(attachmentMime,ext)?ext as AttachmentFormat:undefined;
}

export function attachmentKind(media:string,path:string):AttachmentKind|undefined {
  if(media==='gif'||media==='sticker'||media==='round'||media==='voice')return media;
  const format=formatOf(path);
  if(!format)return;
  const mime=attachmentMime[format];
  if(format==='gif')return 'gif';
  if(format==='tgs')return 'sticker';
  if(mime.startsWith('image/'))return 'photo';
  if(mime.startsWith('video/'))return 'video';
  if(mime.startsWith('audio/'))return 'audio';
}

export function attachmentPath(value:unknown) {
  if(typeof value!=='string'||value.length>1024||/[:\\\u0000-\u001f]/u.test(value))return;
  const parts=value.split('/');
  if(parts.length<2||parts.some(part=>!part||part==='.'||part==='..'||/[. ]$/.test(part)))return;
  return formatOf(value)?value:undefined;
}

async function hashStream(stream:ReadableStream<Uint8Array>,signal?:AbortSignal) {
  const reader=stream.getReader(), hash=sha256.create();
  let size=0;
  try {
    while(true) {
      signal?.throwIfAborted();
      const {done,value}=await reader.read();
      if(done)break;
      size+=value.length;
      if(size>MAX_ATTACHMENT_BYTES)return;
      hash.update(value);
    }
    return size?bytesToHex(hash.digest()):undefined;
  }finally{
    await reader.cancel().catch(()=>{});
    reader.releaseLock();
  }
}

export async function resolveAttachments(
  rows:ReadonlyMap<string,AttachmentReference[]>, input:ImportInput, exportPath:string,
  localMedia:ReadonlyMap<string,File>, scope:string, signal?:AbortSignal,
) {
  if(!rows.size)return;
  const prefix=exportPath.slice(0,exportPath.lastIndexOf('/')+1);
  const tasks=rows.entries();
  const sourceFor=(path:string):AttachmentSource|undefined=>{
    const format=formatOf(path);
    if(!format)return;
    if('token' in input)return {format,url:'wrapped://app/__media/'+input.token+'?path='+encodeURIComponent(path)};
    const file=prefix?localMedia.get(prefix+path):undefined;
    if(file?.size)return {format,file};
  };
  async function consume() {
    for(const [path,messages] of tasks) {
      signal?.throwIfAborted();
      const source=sourceFor(path);
      if(!source)continue;
      let hash:string|undefined;
      let size:number;
      try {
        if('url' in source) {
          const head=await fetch(source.url,{method:'HEAD',signal,cache:'no-store'});
          size=Number(head.headers.get('Content-Length'));
          if(!head.ok||!size)continue;
          if(size<=MAX_ATTACHMENT_BYTES){
            const response=await fetch(source.url,{signal,cache:'no-store'});
            if(!response.ok||!response.body)continue;
            hash=await hashStream(response.body,signal);
          }
        }else{
          size=source.file.size;
          if(size<=MAX_ATTACHMENT_BYTES)hash=await hashStream(source.file.stream(),signal);
        }
        for(const {row,kind,thumbnail,width,height} of messages){
          const attachment={key:hash??scope+':'+path,hash,kind,source,bytes:size,width,height,
            thumbnail:thumbnail?sourceFor(thumbnail):undefined};
          row.extra={...row.extra,attachment};
        }
      }catch{signal?.throwIfAborted();}
    }
  }
  await Promise.all([consume(),consume()]);
}
