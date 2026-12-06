import { _electron as electron, expect } from '@playwright/test';
import { join } from 'node:path';

const scratch=process.env.WRAPPED_TEST_DIR;
const large=process.env.WRAPPED_TEST_LARGE;
const executablePath=process.env.WRAPPED_TEST_EXE;
if(!scratch||!large||!executablePath)throw new Error('Set WRAPPED_TEST_DIR, WRAPPED_TEST_LARGE and WRAPPED_TEST_EXE.');
const app=await electron.launch({executablePath,args:['--user-data-dir='+join(scratch,'large-profile')],timeout:40_000});
try{
  const page=await app.firstWindow();
  await page.context().setOffline(true);
  await app.evaluate(({dialog},file)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[file]});},large);
  const started=performance.now();
  await page.getByRole('button',{name:'Загрузить экспорт',exact:true}).click();
  await expect(page.getByRole('button',{name:'Отменить операцию'})).toBeVisible();
  const response=await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(document.title))));
  expect(response).toBe('Telegram Wrapped');
  await expect(page.getByRole('heading',{name:'Твой год, твои правила'})).toBeVisible({timeout:180_000});
  const imported=performance.now();
  await expect(page.locator('.form-summary')).toContainText(/1\s000\s000/);
  await page.getByRole('button',{name:'Запустить анализ'}).click();
  await expect(page.getByRole('heading',{name:'Твой год в Telegram'})).toBeVisible({timeout:180_000});
  const done=performance.now();
  await page.getByRole('button',{name:'Следующая история'}).click();
  await expect(page.locator('.story-value [aria-label]')).toHaveAttribute('aria-label',/500\s000/);
  console.log(JSON.stringify({process:'packaged Electron',messages:1000000,sent:500000,importMs:Math.round(imported-started),analysisMs:Math.round(done-imported),animationFrameDuringImport:true}));
}finally{await app.close();}
