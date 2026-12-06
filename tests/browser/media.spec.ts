import { expect,test } from '@playwright/test';
import { join } from 'node:path';
import { makeMediaExport } from '../fixtures/media-export.mjs';

test('links local media across chats, counts exact copies, opens previews, and plays records',async({page},testInfo)=>{
  const folder=testInfo.outputPath('fictional-media-export');
  await makeMediaExport(folder);
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/');
  await page.getByLabel('Папка экспорта',{exact:true}).setInputFiles(folder);
  await expect(page.getByRole('heading',{name:'Твой год, твои правила'})).toBeVisible();
  await page.getByRole('button',{name:'Запустить анализ'}).click();
  await page.getByRole('button',{name:'Выйти из историй'}).click();
  await page.getByRole('button',{name:'Медиа',exact:true}).first().click();

  const section=(name:string)=>page.locator('section.stats-card').filter({has:page.getByRole('heading',{name,exact:true})});
  await expect(section('Фото · чаще всего').getByRole('button',{name:'#1 · 3 раза'})).toBeVisible();
  await expect(section('Все доступные файлы · 8')).toBeVisible();
  await page.getByLabel('Направление').selectOption('sent');
  await expect(section('Фото · чаще всего').getByRole('button',{name:'#1 · 2 раза'})).toBeVisible();
  await page.getByLabel('Направление').selectOption('received');
  await expect(section('Фото · чаще всего').getByRole('button',{name:'#1 · 1 раз'})).toBeVisible();
  await page.getByLabel('Направление').selectOption('all');
  await page.getByLabel('Топы').selectOption('rare');
  await section('GIF · реже всего').getByRole('button',{name:'#1 · 1 раз'}).click();
  const viewer=page.getByRole('dialog');
  await expect.poll(()=>viewer.locator('img').evaluate((node:HTMLImageElement)=>node.naturalWidth)).toBe(128);
  await viewer.getByRole('button',{name:'Следующий файл'}).click();
  if(testInfo.project.name!=='webkit')
    await expect.poll(()=>viewer.locator('video').evaluate((node:HTMLVideoElement)=>node.videoWidth)).toBe(128);
  await viewer.getByRole('button',{name:'Закрыть',exact:true}).click();

  await section('Стикеры · реже всего').getByRole('button',{name:'#1 · 2 раза'}).click();
  await expect(viewer.locator('canvas')).toBeVisible();
  await viewer.getByRole('button',{name:'Закрыть',exact:true}).click();
  const voice=section('Голосовые · рекорды с воспроизведением');
  await expect(voice.getByRole('button',{name:'Самое длинное · 4 сек'})).toBeVisible();
  await voice.getByRole('button',{name:'Самое короткое · 1 сек'}).click();
  if(testInfo.project.name!=='webkit'){
    const audio=viewer.locator('audio');
    await expect.poll(()=>audio.evaluate((node:HTMLAudioElement)=>Math.round(node.duration))).toBe(1);
    await audio.evaluate((node:HTMLAudioElement)=>node.play());
    await expect.poll(()=>audio.evaluate((node:HTMLAudioElement)=>node.currentTime)).toBeGreaterThan(0);
  }
  await viewer.getByRole('button',{name:'Закрыть',exact:true}).click();
  await expect(section('Кружочки · рекорды с воспроизведением').getByRole('button',{name:'Самое короткое · 1 сек'})).toBeVisible();
  await page.getByRole('button',{name:'Голос и звонки',exact:true}).first().click();
  await expect(section('Твои голосовые')).toContainText('1 мин 39 сек');
  await expect(section('Твои голосовые')).toContainText('В среднем');
  expect(errors).toEqual([]);
});

test('JSON-only analysis still counts media metadata and omits unlinked files',async({page},testInfo)=>{
  const folder=testInfo.outputPath('fictional-json-only-export');
  await makeMediaExport(folder);
  await page.goto('/');
  await page.getByLabel('Файлы экспорта').setInputFiles(join(folder,'result.json'));
  await page.getByRole('button',{name:'Запустить анализ'}).click();
  await page.getByRole('button',{name:'Выйти из историй'}).click();
  await page.getByRole('button',{name:'Медиа',exact:true}).first().click();
  await expect(page.getByText('За этот период файлов не найдено.',{exact:false})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Отправленные медиа'})).toBeVisible();
  await expect(page.getByRole('heading',{name:/Все доступные файлы/})).toHaveCount(0);
});
