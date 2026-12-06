import { _electron as electron, expect } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join,resolve } from 'node:path';

const scratch=resolve(process.env.WRAPPED_TEST_DIR??'.desktop-test');
await mkdir(scratch,{recursive:true});
const target=process.env.WRAPPED_TEST_EXE;
const fixtureDir=join(scratch,'fictional-export');
await mkdir(fixtureDir,{recursive:true});
await writeFile(join(fixtureDir,'photo.jpg'),'Synthetic attachment ignored by import');
const name='Мика · синтетический собеседник для проверки очень длинного имени';
const fixture=join(fixtureDir,'result.json');
await writeFile(fixture,JSON.stringify({personal_information:{user_id:91,first_name:'Ира'},chats:{list:[
  {type:'personal_chat',id:92,name,messages:[
    {type:'message',id:1,from_id:'user92',from:name,date:'2024-02-29T10:00:00Z',text:'Fictional marker ☕'},
    ...Array.from({length:11},(_,i)=>({type:'message',id:i+2,from_id:'user91',from:'Ира',date:'2024-02-29T10:'+String(i+10)+':00Z',
      text:'Тестовая строка! ✨ Как дела?',media_type:i===0?'voice_message':undefined,duration_seconds:i===0?37:undefined})),
  ]},
  {type:'private_group',id:12,name:'Группа с частичными данными',messages:[
    {type:'message',id:1,from_id:'user91',date:'2024-03-01T10:00:00Z',text:'Проверка'},
  ]},
]}}));
const output=join(scratch,'desktop-preview.png');
const args=target?[]:['desktop/main.cjs'];
const application=await electron.launch({executablePath:target,args:[...args,'--user-data-dir='+join(scratch,'desktop-smoke-profile')],timeout:40_000});
try {
  const page=await application.firstWindow();
  page.setDefaultTimeout(15_000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const audited=[];
  page.on('request',req=>{if(!req.url().startsWith('wrapped://app/')&&!req.url().startsWith('blob:'))audited.push(req.url());});
  await page.context().setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading',{name:'Твой год в Telegram'})).toBeVisible();
  expect(await page.evaluate(()=>typeof window.wrappedNative?.pick)).toBe('function');
  expect(await page.evaluate(()=>typeof window.require)).toBe('undefined');
  await page.screenshot({path:join(scratch,'desktop-home.png')});
  await application.evaluate(({dialog}, paths)=>{
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[paths.folder]});
    dialog.showSaveDialog=async()=>({canceled:false,filePath:paths.output});
  },{folder:fixtureDir,output});
  await page.getByRole('button',{name:'Выбрать папку',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Твой год, твои правила'})).toBeVisible();
  await expect(page.getByLabel('Год',{exact:true})).toHaveValue('2024');
  await page.getByRole('button',{name:'Запустить анализ'}).click();
  await expect(page.getByRole('main',{name:'Истории Wrapped'})).toBeVisible();
  await page.getByRole('button',{name:'Полноэкранный режим'}).click();
  await expect.poll(()=>application.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].isFullScreen())).toBe(true);
  await page.getByRole('button',{name:'Полноэкранный режим'}).click();
  await expect.poll(()=>application.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].isFullScreen())).toBe(false);
  await page.getByRole('button',{name:'Следующая история'}).click();
  await expect(page.getByRole('heading',{name:'Сколько ты написал'})).toBeVisible();
  await expect(page.locator('.story-value [aria-label="12"]')).toBeVisible();
  await page.waitForTimeout(900);
  await page.screenshot({path:join(scratch,'desktop-story.png')});
  await page.getByRole('button',{name:'Выйти из историй'}).click();
  await page.getByRole('button',{name:'Необычная статистика',exact:true}).first().click();
  await expect(page.getByRole('heading',{name:'Знаки препинания'})).toBeVisible();
  await page.screenshot({path:join(scratch,'desktop-unusual.png')});
  await page.getByRole('button',{name:'Группы',exact:true}).first().click();
  await expect(page.getByText('Только собственные сообщения',{exact:false})).toBeVisible();
  await page.getByRole('button',{name:'Открыть истории'}).click();
  await expect(page.getByRole('heading',{name:'Сколько ты написал'})).toBeVisible();
  await page.getByRole('button',{name:'Сохранить эту историю'}).click();
  await page.getByRole('button',{name:'Сохранить PNG'}).click();
  await expect(page.getByRole('button',{name:'Открыть папку'})).toBeVisible();
  const png=await readFile(output);
  expect(png.subarray(1,4).toString()).toBe('PNG');
  expect([png.readUInt32BE(16),png.readUInt32BE(20)]).toEqual([1080,1920]);
  expect(errors).toEqual([]);expect(audited).toEqual([]);
  console.log('Packaged Electron: offline startup, sandboxed preload, directory import, 12 counted entries, fullscreen, story resume, unusual statistics, PNG and no external page requests.');
}finally{await application.close();}
