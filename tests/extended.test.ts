import { expect,it } from 'vitest';
import { readExports, mergeExports } from '../src/data/import.ts';
import { analyze, defaultQuery } from '../src/data/analyze.ts';
import { yearsInZone } from '../src/data/time.ts';
import { selectFolderFiles } from '../src/data/fileSelection.ts';

const f=(o:object,name='result.json')=>new File([JSON.stringify(o)],name);
const msg=(id:number,meta:object={})=>({id,from_id:'user1',from:'Ника',type:'message',date:'2024-06-02T10:00:00Z',...meta});
const chat=(id:number,type:string,messages:object[])=>({id,type,name:type,messages});
const profile=(user_id:number,chats:object[],extra:object={})=>({personal_information:{user_id,first_name:'Ника',phone_number:'PRIVATE_PHONE'},chats:{list:chats},...extra});
const q={...defaultQuery(2024),owner:'user1',zone:'UTC',excludedKinds:[],excludedScopes:[]};

it('rejects different accounts in a batch and across updates',async()=>{
  await expect(readExports([f(profile(1,[])),f(profile(3,[]))])).rejects.toMatchObject({code:'account'});
  const data=await readExports([f(profile(1,[]))]);
  const foreign=await readExports([f(profile(3,[]))]);
  expect(()=>mergeExports(data,foreign)).toThrow('account');
  expect(data.catalog.owner).toBe('user1');
});
it('merges overlapping snapshots, retaining rich metadata and latest edits',async()=>{
  const a=await readExports([f(profile(1,[chat(2,'personal_chat',[
    msg(4,{text:'Before',media_type:'voice_message',duration_seconds:12,forwarded_from:'Alias'}),
  ])]))]);
  const b=await readExports([f(profile(1,[chat(2,'personal_chat',[
    msg(4,{text:'Edited text https://example.org/a',edited_unixtime:'1718000000'}),
    msg(5,{media_type:'sticker',sticker_emoji:'🎉',reply_to_message_id:4,reactions:[{emoji:'👍',count:3}]}),
  ])]))]);
  const s=analyze(mergeExports(a,b),q);
  expect([s.sent,s.voice.seconds,s.quality.duplicates]).toEqual([2,12,1]);
  expect(s.more).toMatchObject({forwarded:1,edited:1,replies:1,links:1,domains:[['example.org',1]],stickers:[['🎉',1]],reactions:[['👍',3]]});
});
it('distinguishes partial group visibility and category summaries',async()=>{
  const data=await readExports([f(profile(1,[
    chat(2,'personal_chat',[msg(1)]),chat(3,'private_group',[msg(1)]),
    chat(4,'public_supergroup',[msg(1),msg(2,{from_id:'user4'})]),
    chat(5,'public_channel',[msg(1,{from_id:'channel5'})]),chat(6,'private_channel',[msg(1)]),
    chat(7,'bot_chat',[msg(1)]),chat(1,'saved_messages',[msg(1)]),chat(8,'mystery_chat',[msg(1)]),
  ],{left_chats:{list:[chat(9,'private_supergroup',[msg(1)])]}}))]);
  const s=analyze(data,q);
  expect(s.groups.map(c=>c.visibility).sort()).toEqual(['multiple','own','own']);
  expect(s.scopes).toMatchObject({privateGroup:2,publicGroup:1,privateChannel:1,publicChannel:1,left:1,bot:1,saved:1,personal:1,other:1});
  expect(s.people).toHaveLength(1);
  expect(analyze(data,{...q,excludedScopes:['left']}).groups).toHaveLength(2);
  expect(analyze(data,{...q,ownerOnly:true}).groupOthers).toBe(0);
  expect(analyze(data,{...q,confirmedGroups:[s.groups[0].key]}).groups[0].visibility).toBe('confirmed');
});
it('uses message years in the selected zone and stories only when supplied',async()=>{
  const data=await readExports([f(profile(1,[chat(2,'personal_chat',[msg(1,{date:'2023-12-31T23:10:00Z'})])],
    {stories:[{date:'2024-06-01T10:11:12',media:'stories/a.jpg'}],contacts:{list:[{date:'1999-01-01T00:00:00'}]}}))]);
  expect(yearsInZone(data.catalog,'UTC')).toEqual([2023]);
  expect(yearsInZone(data.catalog,'Europe/Moscow')).toEqual([2024]);
  expect(analyze(data,{...q,zone:'Europe/Moscow'}).more.stories).toBe(1);
  expect(analyze(await readExports([f(profile(1,[]))]),q).more.stories).toBeNull();
});
it('ignores media and auxiliary lists when choosing an export directory',()=>{
  const files=[f({},'result.json'),f({},'other_data.json'),new File(['ignored'],'photo.jpg'),f({},'result.json')];
  for(const [i,path] of ['Export/result.json','Export/lists/other_data.json','Export/photos/photo.jpg','Export/another/result.json'].entries())
    Object.defineProperty(files[i],'webkitRelativePath',{value:path});
  expect(selectFolderFiles(files)).toEqual([files[0],files[3]]);
});
