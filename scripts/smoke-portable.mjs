import { chromium, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

const executable=process.env.WRAPPED_TEST_EXE;
if(!executable)throw new Error('Set WRAPPED_TEST_EXE to the portable executable.');
const port=process.env.WRAPPED_TEST_CDP_PORT??'4193';
const endpoint='http://127.0.0.1:'+port;
const child=spawn(executable,['--remote-debugging-address=127.0.0.1','--remote-debugging-port='+port],{
  windowsHide:true,stdio:'ignore',
});
let browser;
try{
  await expect.poll(async()=>{
    try{return (await fetch(endpoint+'/json/version')).ok;}catch{return false;}
  },{timeout:90_000}).toBe(true);
  browser=await chromium.connectOverCDP(endpoint);
  const context=browser.contexts()[0];
  const page=context.pages().find(p=>p.url().startsWith('wrapped://app/'))??context.pages()[0];
  await expect(page.getByRole('heading',{name:'Твой год в Telegram'})).toBeVisible({timeout:25_000});
  await context.setOffline(true);
  await page.getByRole('button',{name:'Смотреть демо',exact:true}).click();
  await expect(page.getByRole('main',{name:'Истории Wrapped'})).toBeVisible({timeout:25_000});
  await page.getByRole('button',{name:'Выйти из историй'}).click();
  await expect(page.getByRole('heading',{name:'Твой год в цифрах'})).toBeVisible();
  await page.getByRole('button',{name:'Закрыть окно',exact:true}).click().catch(()=>{});
  if(child.exitCode===null)await Promise.race([once(child,'exit'),new Promise(resolve=>setTimeout(resolve,7000))]);
  console.log('Portable EXE launched directly, loaded bundled assets, and opened demo and statistics offline.');
}finally{
  await browser?.close().catch(()=>{});
  if(child.exitCode===null)child.kill();
}
