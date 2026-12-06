import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const library=new URL('./synthetic-media/',import.meta.url);
const paths={
  photo:'chats/chat_001/photos/photo_1.jpg',photoCopy:'chats/chat_002/photos/different-name.jpg',
  sticker:'chats/chat_001/stickers/AnimatedSticker (1).tgs',
  stickerCopy:'chats/chat_002/stickers/AnimatedSticker (4).tgs',
  thumbnail:'chats/chat_001/stickers/AnimatedSticker (1).tgs_thumb.jpg',
  gif:'chats/chat_001/video_files/loop.gif.mp4',imageGif:'chats/chat_001/video_files/loop.gif',
  short:'chats/chat_001/voice_messages/voice_1.ogg',long:'chats/chat_001/voice_messages/voice_2.ogg',
  round:'chats/chat_001/round_video_messages/short.mp4',longRound:'chats/chat_002/round_video_messages/long.mp4',
};
const prop=k=>({a:0,k});
const vector=gzipSync(JSON.stringify({v:'5.9.0',fr:30,ip:0,op:30,w:256,h:256,ddd:0,tgs:1,assets:[],layers:[
  {ddd:0,ind:1,ty:4,nm:'Synthetic circle',sr:1,ip:0,op:30,st:0,ks:{o:prop(100),r:prop(0),p:prop([128,128,0]),a:prop([0,0,0]),s:prop([100,100,100])},
    shapes:[{ty:'el',d:1,s:prop([166,166]),p:prop([0,0])},{ty:'fl',c:prop([.31,.74,.98,1]),o:prop(100),r:1}]},
]}));

export async function makeMediaExport(root){
  for(const [key,path] of Object.entries(paths)){
    const target=join(root,path);
    await mkdir(join(target,'..'),{recursive:true});
    if(key==='sticker'||key==='stickerCopy')await writeFile(target,vector);
    else {
      const sample=key==='short'||key==='long'?key+'.ogg':key==='imageGif'?'pattern.gif':
        ['round','longRound','gif'].includes(key)?'pattern.mp4':'pattern.jpg';
      await copyFile(new URL(sample,library),target);
      // The second video has different bytes. Its MP4 decoder ignores the trailing free box.
      if(key==='longRound'){
        const {appendFile}=await import('node:fs/promises');
        await appendFile(target,Buffer.from([0,0,0,8,102,114,101,101]));
      }
    }
  }
  const date='2024-06-08T10:00:00Z';
  const msg=(id,fields,owner=true)=>({id,type:'message',from:owner?'Ира':'Мика',from_id:owner?'user1':'user2',date,text:'',...fields});
  const photo=path=>({photo:path,width:120,height:90});
  const file=(media_type,path,rest={})=>({media_type,file:path,...rest});
  await writeFile(join(root,'result.json'),JSON.stringify({
    personal_information:{user_id:1,first_name:'Ира'},chats:{list:[
      {id:2,type:'personal_chat',name:'Мика',messages:[
        msg(1,photo(paths.photo)),msg(2,photo(paths.photo),false),
        msg(3,file('sticker',paths.sticker,{sticker_emoji:'🟦',thumbnail:paths.thumbnail})),
        msg(4,file('animation',paths.gif,{thumbnail:paths.thumbnail})),
        msg(5,file('animation',paths.gif,{thumbnail:paths.thumbnail})),msg(6,file('animation',paths.imageGif)),
        msg(7,file('voice_message',paths.short,{duration_seconds:1})),msg(8,file('voice_message',paths.long,{duration_seconds:4})),
        msg(9,file('voice_message','(File not included. Change data exporting settings to download.)',{duration_seconds:99})),
        msg(10,file('video_message',paths.round,{duration_seconds:1})),
        msg(11,photo('chats/chat_001/photos/missing.jpg')),
        msg(12,photo('chats/chat_001/photos/../../../private.jpg')),
      ]},
      {id:3,type:'personal_chat',name:'Сэм',messages:[
        msg(1,photo(paths.photoCopy)),msg(2,file('sticker',paths.stickerCopy,{sticker_emoji:'🔵'})),
        msg(3,file('video_message',paths.longRound,{duration_seconds:2})),
      ]},
    ]},
  }));
}
