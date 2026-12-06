import { expect,it } from 'vitest';
import { defaultQuery, analyze } from '../src/data/analyze.ts';
import { readExports } from '../src/data/import.ts';

it('counts graphemes, folded letters, punctuation, phrases and duration records exactly',async()=>{
  const text='Снова кофе! Снова кофе? Снова кофе. ☕ 👍🏽';
  const chat={type:'personal_chat',id:2,name:'Synthetic',messages:[
    {id:1,type:'message',from_id:'user1',date:'2024-12-31T23:00:00Z',text,media_type:'voice_message',duration_seconds:12},
    {id:2,type:'message',from_id:'user1',date:'2025-01-01T02:00:00Z',text:'№ 11',media_type:'voice_message',duration_seconds:190},
    {id:3,type:'message',from_id:'user1',date:'2025-01-03T02:00:00Z',media_type:'voice_message'},
  ]};
  const data=await readExports([new File([JSON.stringify(chat)],'synthetic.json')]);
  const s=analyze(data,{...defaultQuery(2024),end:'2025-12-31',owner:'user1',zone:'UTC'});
  expect(s.textDetail.letters).toContainEqual(['с',3]);
  expect(s.textDetail.punctuation).toContainEqual(['!',1]);
  expect(s.textDetail.punctuation).toContainEqual(['?',1]);
  expect(s.textDetail.digits).toContainEqual(['1',2]);
  expect(s.textDetail.expressions).toContainEqual(['снова кофе',3]);
  expect(s.textDetail.emojiMessages).toBe(1);
  expect(s.emoji).toContainEqual(['👍🏽',1]);
  expect(s.voice).toMatchObject({count:3,timed:2,seconds:202,max:190,maxDay:'2025-01-01',bins:[1,0,0,1,0]});
  expect(s.insights.newYear).toEqual(['2024',2]);
  expect(s.insights.longestGap).toBe(1);
});
