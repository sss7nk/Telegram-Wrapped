import { expect,test } from '@playwright/test';

test('story scenes use different motion and resurface after returning',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/');
  await page.getByLabel('Год анализа').selectOption('2025');
  await page.getByRole('button',{name:'Смотреть демо'}).click();
  await expect(page.locator('.scene-launch .launch-plane')).toBeVisible();
  expect(await page.locator('.launch-plane').evaluate(el=>getComputedStyle(el).animationName)).toBe('lift-off');
  async function scene(title:string,selector:string,animation:string) {
    await page.locator('.progress-segments').getByRole('button',{name:title,exact:true}).click();
    const art=page.locator(selector).first();
    await expect(art).toBeVisible();
    expect(await art.evaluate(el=>getComputedStyle(el).animationName)).toBe(animation);
  }
  await scene('Твои голосовые','.scene-wave .wave-column','swelling');
  await scene('Твой любимый эмодзи','.scene-emoji .emoji-glyph','emoji-orbit');
  await scene('Словарь года','.word-cluster > span','word-assemble');
  await scene('Ближайшая орбита','.story-ranking > li','rank-in');
  await scene('Самая ранняя дата в этих диалогах','.scene-memory .memory-light','memory-pulse');
  await scene('Твои достижения','.scene-crest .crest-reveal','crest-arrival');
  await page.getByRole('button',{name:'Выйти из историй'}).click();
  await page.getByRole('button',{name:'Открыть истории'}).click();
  await expect(page.locator('.scene-crest .crest-reveal')).toBeVisible();
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect.poll(()=>page.locator('.scene-crest .crest-reveal').evaluate(el=>Number.parseFloat(getComputedStyle(el).animationDuration))).toBeLessThan(.001);
});
