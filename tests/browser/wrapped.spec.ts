import { expect,test } from '@playwright/test';
import type { Page } from '@playwright/test';

const msg=(id:number,owner:boolean,date:string,text:string)=>({id,type:'message',from:owner?'Ира':'Мика',from_id:owner?'user1':'user2',date,text});
const chat={id:2,type:'personal_chat',name:'Мика',messages:[
  msg(1,false,'2024-01-03T08:00:00Z','Hello ☕'),
  msg(2,true,'2024-01-03T09:00:00Z','Привет <img src="https://invalid.example/WRAPPED_PRIVATE_CANARY" onerror="alert(1)"> 👨‍👩‍👧‍👦'),
  msg(3,true,'2024-02-29T10:00:00Z','очень хорошо'),
  msg(4,true,'2025-01-03T10:00:00Z','Другое время'),
]};
const full={personal_information:{user_id:1,first_name:'Ира'},chats:{list:[
  chat,{id:5,type:'private_group',name:'Группа',messages:[msg(1,true,'2024-04-04T08:00:00Z','группа'),msg(2,false,'2024-04-04T09:00:00Z','ответ')]},
]}};
const json=(value:unknown)=>({name:'synthetic-fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))});
async function openDemo(page:Page){
  await page.goto('/');
  await page.getByRole('button',{name:'Смотреть демо'}).click();
  await expect(page.getByRole('main',{name:'Истории Wrapped'})).toBeVisible();
  await expect(page.getByText('Демо',{exact:true})).toBeVisible();
}
async function setFiles(page:Page,value:unknown) {
  await page.goto('/');
  await page.getByLabel('Файлы экспорта').setInputFiles(json(value));
  await expect(page.getByRole('heading',{name:'Твой год, твои правила'})).toBeVisible();
}
test('real schema → year → stories → filters → contact → PNG → clear',async({page})=>{
  const external:string[]=[];
  const dataTraffic:string[]=[];
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',req=>{
    if(!req.url().startsWith('http://127.0.0.1:4173/')&&!req.url().startsWith('blob:'))external.push(req.url());
    if(req.method()!=='GET'||decodeURIComponent(req.url()).includes('WRAPPED_PRIVATE_CANARY'))dataTraffic.push(req.url());
  });
  await setFiles(page,full);
  await page.getByLabel('Год',{exact:true}).selectOption('2024');
  await expect(page.getByLabel('Твой аккаунт',{exact:true})).toHaveValue('user1');
  await page.getByRole('button',{name:'Запустить анализ'}).click();
  await expect(page.getByRole('heading',{name:'Твой год в Telegram'})).toBeVisible();
  await page.getByRole('button',{name:'Следующая история'}).click();
  await expect(page.getByRole('heading',{name:'Сколько ты написал'})).toBeVisible();
  await expect(page.locator('.story-value [aria-label="3"]')).toBeVisible();
  await page.locator('body').press('ArrowRight');
  await expect(page.getByRole('heading',{name:'Тебе тоже писали'})).toBeVisible();
  await page.getByRole('button',{name:'Все истории'}).click();
  await page.getByRole('dialog').getByRole('button',{name:/Самое длинное сообщение/}).click();
  await page.getByRole('button',{name:'Показать текст'}).click();
  await expect(page.getByRole('dialog').getByText(/WRAPPED_PRIVATE_CANARY/)).toBeVisible();
  await expect(page.getByRole('dialog').locator('img')).toHaveCount(0);
  await page.getByRole('button',{name:'Закрыть',exact:true}).click();
  await page.getByRole('button',{name:'Выйти из историй'}).click();
  await expect(page.getByRole('heading',{name:'Твой год в цифрах'})).toBeVisible();
  await page.getByRole('button',{name:'Сравнение',exact:true}).click();
  await page.getByLabel('Первый год').selectOption('2024');

  await page.getByLabel('Второй год').selectOption('2025');
  await page.getByRole('checkbox',{name:/Одинаковые календарные периоды/}).uncheck();
  await page.getByRole('button',{name:'Сравнить',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Твой год в цифрах'})).toBeVisible();
  await page.getByRole('button',{name:'Сравнение',exact:true}).click();
  await expect(page.locator('.data-grid > div').filter({has:page.getByText('Отправлено',{exact:true})})).toContainText('3 → 1');
  await page.getByRole('button',{name:'Фильтры',exact:true}).click();
  await page.getByText('Фильтры переписок',{exact:true}).click();
  await page.getByRole('checkbox',{name:'Частные группы',exact:true}).uncheck();
  await page.getByRole('button',{name:'Запустить анализ'}).click();
  await page.getByRole('button',{name:'Обзор',exact:true}).click();
  await expect(page.locator('.summary-metric').filter({hasText:'Отправлено'})).toContainText('2');
  await page.getByRole('button',{name:'Собеседники',exact:true}).click();
  await page.getByRole('button',{name:'Итоги с Мика'}).click();
  await expect(page.getByRole('heading',{name:'Ваша общая орбита'})).toBeVisible();
  await page.getByRole('button',{name:'Повторить историю'}).click();
  await expect(page.getByRole('heading',{name:'Ваша общая орбита'})).toBeVisible();
  await page.getByRole('button',{name:'Сохранить эту историю'}).click();
  await page.getByRole('button',{name:'1:1',exact:true}).click();
  const awaited=page.waitForEvent('download');
  await page.getByRole('button',{name:'Скачать PNG'}).click();
  const png=await awaited;
  const {readFile}=await import('node:fs/promises');
  const bytes=await readFile((await png.path())!);
  expect(bytes.subarray(1,4).toString()).toBe('PNG');
  expect(bytes.readUInt32BE(16)).toBe(1080);
  expect(bytes.readUInt32BE(20)).toBe(1080);
  await page.getByRole('button',{name:'Закрыть',exact:true}).click();
  await page.getByRole('button',{name:'Выйти из историй'}).click();
  await page.getByRole('button',{name:'Настройки',exact:true}).click();
  await page.getByRole('button',{name:'Сбросить все данные'}).click();
  await page.getByRole('button',{name:'Очистить данные'}).click();
  await expect(page.getByRole('button',{name:'Загрузить экспорт'})).toBeVisible();
  expect(external).toEqual([]);expect(dataTraffic).toEqual([]);expect(errors).toEqual([]);
});

test('rejects malformed JSON and asks for a profile on a single chat',async({page})=>{
  await page.goto('/');
  await page.getByLabel('Файлы экспорта').setInputFiles({name:'broken.json',mimeType:'application/json',buffer:Buffer.from('{oops')});
  await expect(page.getByRole('alert')).toContainText('JSON повреждён');
  await setFiles(page,chat);
  await expect(page.getByRole('button',{name:'Запустить анализ'})).toBeDisabled();
  await page.getByLabel('Твой аккаунт',{exact:true}).selectOption('user1');
  await page.getByLabel('Год',{exact:true}).selectOption('2025');
  await page.getByRole('button',{name:'Запустить анализ'}).click();
  await expect(page.getByRole('heading',{name:'Твой год в Telegram'})).toBeVisible();
});

test('synthetic demo works after a cold offline reload, in English, with no page overflow',async({page,context,browserName})=>{
  await page.goto('/');
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true);
  if(browserName!=='webkit')await context.setOffline(true);
  await page.reload();
  await page.getByRole('button',{name:'Настройки',exact:true}).click();
  await page.getByLabel('Язык').selectOption('en');
  await page.getByRole('button',{name:'Close',exact:true}).click();
  await page.getByRole('button',{name:'Play demo'}).click();
  await expect(page.getByRole('heading',{name:'Your year on Telegram'})).toBeVisible();
  await expect(page.getByText('Demo',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'All stories'}).click();
  expect(await page.getByRole('dialog').locator('.story-map li').count()).toBeGreaterThanOrEqual(25);
  await page.getByRole('button',{name:'Close',exact:true}).click();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('demo playback, mode navigation and reopening',async({page})=>{
  await openDemo(page);
  await page.getByRole('button',{name:'Автовоспроизведение'}).click();
  await expect(page.getByRole('button',{name:'Пауза'})).toBeVisible();
  await page.getByRole('button',{name:'Пауза'}).click();
  await page.getByRole('button',{name:'Выйти из историй'}).click();
  await page.getByRole('button',{name:'Открыть истории'}).click();
  await expect(page.getByRole('heading',{name:'Твой год в Telegram'})).toBeVisible();
});
