import { chromium, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve,join } from 'node:path';

const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser=await chromium.launch({executablePath:process.env.WRAPPED_CHROMIUM??(existsSync(edge)?edge:undefined),args:['--disable-background-networking']});
const root=resolve(process.env.WRAPPED_TEST_DIR??'.visual');
await mkdir(root,{recursive:true});
const base=process.env.WRAPPED_TEST_URL??'http://127.0.0.1:4181/';
let total=0;
try{
  for(const [name,width,height] of [['desktop',1440,940],['mobile',390,844]]){
    const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',isMobile:name==='mobile',hasTouch:name==='mobile'});
    await page.goto(base);
    await page.locator('.hero h1').waitFor();
    await page.locator('select').first().selectOption('2025');
    await page.screenshot({path:join(root,name+'-home.png'),fullPage:true});
    await page.getByRole('button',{name:'Смотреть демо'}).click();
    await page.locator('.story-title').waitFor();
    const slices=page.locator('.progress-segments button');
    for(let i=0,length=await slices.count();i<length;i++){
      await slices.nth(i).click();
      const id=(await page.locator('.story').getAttribute('class')).match(/art-([\w-]+)/)?.[1];
      expect(id).toBeTruthy();
      await expect(page.locator('.story svg[data-scene]')).toBeVisible();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      await page.screenshot({path:join(root,name+'-'+String(i+1).padStart(2,'0')+'-'+id+'.png'),animations:'disabled'});
      total++;
    }
    await page.getByRole('button',{name:'Выйти из историй'}).click();
    await page.getByRole('button',{name:'Необычная статистика'}).click();
    await page.screenshot({path:join(root,name+'-unusual.png'),fullPage:true});
    await page.getByRole('button',{name:'Настройки',exact:true}).click();
    await page.getByLabel('Тема').selectOption('ocean');
    await page.getByRole('button',{name:'Закрыть',exact:true}).click();
    await page.getByRole('button',{name:'Собеседники',exact:true}).click();
    await page.locator('.chat-row .icon-btn').first().click();
    await expect(page.getByRole('heading',{name:'Ваша общая орбита'})).toBeVisible();
    await page.screenshot({path:join(root,name+'-pair-ocean.png')});
    await page.close();
  }
  console.log(`Rendered ${total} story views across desktop and mobile, plus landing, unusual statistics and duet.`);
}finally{await browser.close();}
