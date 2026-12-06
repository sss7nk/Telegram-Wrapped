import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';

const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const chromium=process.env.WRAPPED_CHROMIUM??(process.platform==='win32'&&existsSync(edge)?edge:undefined);
const launchOptions={executablePath:chromium,args:['--disable-background-networking']};
export default defineConfig({
  testDir:'./tests/browser',timeout:60_000,workers:2,reporter:'list',outputDir:process.env.WRAPPED_E2E_OUTPUT??'test-results',
  use:{baseURL:'http://127.0.0.1:4173',contextOptions:{reducedMotion:'reduce'},timezoneId:'Europe/Moscow',trace:'retain-on-failure'},
  webServer:{command:'node scripts/serve.mjs --no-open',url:'http://127.0.0.1:4173',timeout:45_000,reuseExistingServer:false,env:{WRAPPED_PORT:'4173'}},
  projects:[
    {name:'desktop',use:{...devices['Desktop Chrome'],launchOptions}},
    {name:'mobile',use:{...devices['Pixel 7'],launchOptions}},
    ...(process.env.WRAPPED_WEBKIT?[{name:'webkit',use:{...devices['iPhone 13']}}]:[]),
  ],
});
