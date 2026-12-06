import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = new URL('../dist/',import.meta.url);
const entries = (await readdir(base,{recursive:true,withFileTypes:true}))
  .filter(entry=>entry.isFile()&&entry.name!=='sw.js')
  .map(entry=>relative(fileURLToPath(base),join(entry.parentPath,entry.name)).replaceAll('\\','/'))
  .sort();
const hash = createHash('sha256');
for(const name of entries) hash.update(await readFile(new URL(name,base)));
const version = hash.digest('hex').slice(0,14);
await writeFile(new URL('sw.js',base),`
const tag = 'telegram-wrapped:' + self.registration.scope + ':';
const cacheName = tag + '${version}';
const assets = ${JSON.stringify(entries)};
const root = new URL(self.registration.scope);
const cached = new Set(assets.map(name => new URL(name,root).href));
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(cacheName);
  await cache.addAll([...cached]);
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const names = await caches.keys();
  await Promise.all(names.filter(name => name.startsWith(tag) && name !== cacheName).map(name => caches.delete(name)));
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== root.origin) return;
  const key = event.request.mode === 'navigate' && url.pathname === root.pathname ? new URL('index.html',root).href : url.href;
  if (!cached.has(key)) return;
  event.respondWith(caches.open(cacheName).then(cache => cache.match(key)).then(hit => hit || fetch(event.request)));
});
`);
console.log(`Offline assets: ${entries.length} (${version})`);
