const { app, BrowserWindow, ipcMain, dialog, protocol, session, shell } = require('electron');
const { stat, readdir, realpath, writeFile } = require('node:fs/promises');
const { createReadStream } = require('node:fs');
const { Readable } = require('node:stream');
const { basename, dirname, extname, join, relative, resolve, sep } = require('node:path');
const { randomUUID } = require('node:crypto');

const prefix = 'wrapped://app/';
const ui = resolve(__dirname, '../dist');
const capabilities = new Map();
const mediaCapabilities = new Map();
const mediaTypes={'.gif':'image/gif','.mp4':'video/mp4','.webp':'image/webp','.webm':'video/webm',
  '.tgs':'application/gzip','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.avif':'image/avif','.bmp':'image/bmp',
  '.m4v':'video/mp4','.mov':'video/quicktime','.ogg':'audio/ogg','.oga':'audio/ogg','.opus':'audio/ogg',
  '.mp3':'audio/mpeg','.m4a':'audio/mp4','.aac':'audio/aac','.wav':'audio/wav','.flac':'audio/flac'};
const mediaDirectory=/^(photos|video_files|voice_messages|round_video_messages|stickers|files|animations|gifs|audio_files|thumbnails)$/i;
const csp = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; font-src 'self'; worker-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; manifest-src 'self'; frame-src 'none'; frame-ancestors 'none'";
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.png':'image/png','.webmanifest':'application/manifest+json'};
const headers = {'Content-Security-Policy':csp,'X-Content-Type-Options':'nosniff','Cache-Control':'no-store'};
let window = null, lastSaved = null, allowDrop=true, picking=false, saving=false;

protocol.registerSchemesAsPrivileged([{scheme:'wrapped',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true}}]);
app.setName('Telegram Wrapped');
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('disable-component-update');
app.setAppUserModelId('org.telegramwrapped.desktop');
if(process.env.PORTABLE_EXECUTABLE_DIR) app.setPath('userData',join(app.getPath('appData'),'Telegram Wrapped Portable'));
if(!app.requestSingleInstanceLock()){app.quit();}else{
  app.on('second-instance',()=>{if(window){if(window.isMinimized())window.restore();window.focus();}});
  void app.whenReady().then(start);
}
app.on('window-all-closed',()=>app.quit());
app.on('before-quit',()=>{clearInputs();lastSaved=null;});

function clearInputs(keep) {
  capabilities.clear();
  const retained=new Set(Array.isArray(keep)&&keep.length<=2048?keep:[]);
  for(const token of mediaCapabilities.keys())if(!retained.has(token))mediaCapabilities.delete(token);
}

function start() {
  const local=session.fromPartition('persist:wrapped-desktop-v1');
  local.setPermissionCheckHandler(()=>false);
  local.setPermissionRequestHandler((_contents,_permission,callback)=>callback(false));
  local.setDisplayMediaRequestHandler((_request,callback)=>callback({}));
  local.setDevicePermissionHandler(()=>false);
  local.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*','file://*/*']},(_details,callback)=>callback({cancel:true}));
  local.on('will-download',event=>event.preventDefault());
  local.protocol.handle('wrapped',serve);
  window = new BrowserWindow({width:1320,height:940,minWidth:380,minHeight:520,show:false,frame:false,autoHideMenuBar:true,
    backgroundColor:'#0a0a11',icon:join(__dirname,'assets','icon.ico'),
    webPreferences:{session:local,preload:join(__dirname,'preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true,
      webSecurity:true,webviewTag:false,allowRunningInsecureContent:false,scrollBounce:false}});
  const content=window.webContents;
  content.on('will-navigate',event=>event.preventDefault());
  content.on('will-redirect',event=>event.preventDefault());
  content.on('will-attach-webview',event=>event.preventDefault());
  content.setWindowOpenHandler(({url})=>{
    if(url==='https://core.telegram.org/import-export')void shell.openExternal(url);
    return {action:'deny'};
  });
  content.on('before-input-event',(event,input)=>{
    if(input.type!=='keyDown'||input.isAutoRepeat)return;
    if(input.key==='F11'||input.key==='Escape'&&window?.isFullScreen()){
      event.preventDefault();
      window?.setFullScreen(input.key==='Escape'?false:!window.isFullScreen());
    }
  });
  const state=()=>{if(window&&!content.isDestroyed())content.send('window:state',{maximized:window.isMaximized(),fullscreen:window.isFullScreen()});};
  for(const name of ['maximize','unmaximize','enter-full-screen','leave-full-screen'])window.on(name,state);
  content.on('did-finish-load',state);
  content.on('render-process-gone',()=>{
    clearInputs();
    if(window&&!window.isDestroyed())window.loadURL(prefix).catch(()=>{});
  });
  window.on('closed',()=>{window=null;clearInputs();});
  window.once('ready-to-show',()=>window?.show());
  registerHandlers();
  void window.loadURL(prefix);
}

async function serve(request) {
  try {
    const url=new URL(request.url);
    if(url.protocol!=='wrapped:'||url.host!=='app')return new Response(null,{status:403});
    const pathname=decodeURIComponent(url.pathname);
    if(pathname.startsWith('/__media/'))return await serveMedia(request,pathname.slice('/__media/'.length),url.searchParams.get('path'));
    if(request.method!=='GET')return new Response(null,{status:403});
    if(pathname.startsWith('/__export/')){
      const token=pathname.slice('/__export/'.length);
      if(!/^[a-f0-9-]{36}$/.test(token))return new Response(null,{status:404});
      const grant=capabilities.get(token);
      if(!grant||grant.expires<Date.now())return new Response(null,{status:404});
      capabilities.delete(token);
      const info=await stat(grant.path);
      if(!info.isFile()||info.size!==grant.size||info.mtimeMs!==grant.mtime)return new Response(null,{status:409});
      if(grant.mediaRoot)mediaCapabilities.set(token,grant.mediaRoot);
      return new Response(Readable.toWeb(createReadStream(grant.path)),{headers:{...headers,'Content-Type':'application/json','Content-Length':String(info.size)}});
    }
    const filename=pathname==='/'?'index.html':pathname.slice(1);
    if(!/^(?:index\.html|mark\.svg|flight\.webp|manifest\.webmanifest|icon-(?:192|512)\.png|assets\/[\w.-]+)$/.test(filename))return new Response(null,{status:404});
    const path=resolve(ui,filename);
    if(!path.startsWith(ui+sep))return new Response(null,{status:403});
    const ext=extname(path),info=await stat(path);
    if(!info.isFile()||!Object.hasOwn(types,ext))return new Response(null,{status:404});
    return new Response(Readable.toWeb(createReadStream(path)),{headers:{...headers,'Content-Type':types[ext],'Content-Length':String(info.size)}});
  }catch{return new Response(null,{status:404});}
}
async function serveMedia(request,token,path) {
  if(request.method!=='GET'&&request.method!=='HEAD')return new Response(null,{status:405});
  const root=mediaCapabilities.get(token);
  if(!root||!path||path.length>1024||/[:\\\u0000-\u001f]/u.test(path))return new Response(null,{status:404});
  const parts=path.split('/');
  if(parts.length<2||parts.some(part=>!part||part==='.'||part==='..'||/[. ]$/.test(part)))return new Response(null,{status:404});
  if(!parts.slice(0,-1).some(part=>mediaDirectory.test(part)))return new Response(null,{status:404});
  const type=mediaTypes[extname(path).toLowerCase()];
  if(!type)return new Response(null,{status:404});
  const resolved=await realpath(resolve(root,...parts));
  const actual=relative(root,resolved);
  if(actual!==parts.join(sep))return new Response(null,{status:404});
  const info=await stat(resolved);
  if(!info.isFile()||!info.size)return new Response(null,{status:404});
  const responseHeaders={...headers,'Cross-Origin-Resource-Policy':'same-origin','Content-Type':type,'Content-Length':String(info.size),'Accept-Ranges':'bytes'};
  if(request.method==='HEAD')return new Response(null,{headers:responseHeaders});
  const range=request.headers.get('range');
  if(!range)return new Response(Readable.toWeb(createReadStream(resolved)),{headers:responseHeaders});
  const match=/^bytes=(\d*)-(\d*)$/.exec(range);
  const start=match?.[1]?Number(match[1]):Math.max(0,info.size-Number(match?.[2]));
  const end=match?.[1]&&match[2]?Math.min(info.size-1,Number(match[2])):info.size-1;
  if(!match||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end)
    return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+info.size}});
  return new Response(Readable.toWeb(createReadStream(resolved,{start,end})),{status:206,headers:{...responseHeaders,
    'Content-Length':String(end-start+1),'Content-Range':'bytes '+start+'-'+end+'/'+info.size}});
}
function valid(event) {
  const source=event.senderFrame;
  return !!window&&!window.isDestroyed()&&event.sender===window.webContents&&source===window.webContents.mainFrame&&
    (source.url===prefix||source.url===prefix+'index.html');
}
const jsonFile=/\.json$/i, htmlFile=/\.html?$/i, preferred=/^(result|messages)(?:[\s_-][\d()-]+)?\.json$/i;
async function directoryFiles(root) {
  const candidates=[],html=[];
  let directories=[root];
  while(directories.length) {
    const next=[];
    for(const dir of directories) {
      let entries;
      try{entries=await readdir(dir,{withFileTypes:true});}catch{continue;}
      for(const entry of entries) {
        const path=join(dir,entry.name);
        if(entry.isDirectory()&&!/^(lists|photos|video_files|voice_messages|round_video_messages|stickers|files|stories|profile_pictures|contacts|animations|audio_files|thumbnails)$/i.test(entry.name))next.push(path);
        if(entry.isFile()){
          if(jsonFile.test(entry.name)&&!/^other_data\.json$/i.test(entry.name))candidates.push(path);
          else if(/^(export_results|messages)\.html?$/i.test(entry.name))html.push(path);
        }
      }
    }
    directories=next;
  }
  const main=candidates.filter(path=>preferred.test(basename(path)));
  return main.length?main:candidates.length?candidates:html.slice(0,1);
}
async function allowPaths(selected){
  if(!Array.isArray(selected)||selected.length>2048)return [];
  const all=new Map();
  for(const path of selected) {
    if(typeof path!=='string'||path.length>32767||!/^([a-z]:[\\/]|\\\\)/i.test(path))continue;
    try{
      const resolved=await realpath(path);
      const info=await stat(resolved);
      if(info.isDirectory()){
        for(const candidate of await directoryFiles(resolved))all.set(candidate,dirname(candidate));
      }else if(info.isFile()&&(jsonFile.test(resolved)||htmlFile.test(resolved))&&!all.has(resolved))all.set(resolved,null);
    }catch{}
  }
  const files=[];
  for(const [path,mediaRoot] of all){
    if(files.length===2048)break;
    try{
      const info=await stat(path);
      if(!info.isFile())continue;
      const token=randomUUID();
      capabilities.set(token,{path,mediaRoot,size:info.size,mtime:info.mtimeMs,expires:Date.now()+4*3600e3});
      files.push({token,name:basename(path),size:info.size,media:!!mediaRoot});
    }catch{}
  }
  return files;
}
function registerHandlers() {
  function handle(name,callback){
    ipcMain.handle(name,async(event,...args)=>{if(!valid(event))throw new Error('Untrusted request');return callback(...args);});
  }
  handle('native:pick',async(kind)=>{
    if(!['file','folder'].includes(kind)||picking)return [];
    picking=true;
    try{
      const opts=kind==='folder'?{properties:['openDirectory']}:{properties:['openFile','multiSelections'],filters:[{name:'Telegram JSON / HTML',extensions:['json','html','htm']}]};
      const result=await dialog.showOpenDialog(window,opts);
      return result.canceled?null:allowPaths(result.filePaths);
    }finally{picking=false;}
  });
  handle('native:drop',async(paths)=>{
    if(!allowDrop)return [];
    allowDrop=false;
    try{return await allowPaths(paths);}finally{allowDrop=true;}
  });
  handle('native:release',clearInputs);
  handle('native:save',async(type,name,bytes)=>{
    if(saving||!['png','json','csv'].includes(type)||typeof name!=='string'||!/^wrapped[\w-]{0,80}\.(png|json|csv)$/.test(name)||
       extname(name)!=='.'+type||!(bytes instanceof ArrayBuffer)||bytes.byteLength<2||bytes.byteLength>48*1024*1024)return false;
    const buffer=Buffer.from(bytes);
    if(type==='png'&&!buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return false;
    if(type==='json'&&buffer[0]!==123)return false;
    saving=true;
    try{
      const result=await dialog.showSaveDialog(window,{defaultPath:join(lastSaved??app.getPath('downloads'),name),
        filters:[{name:type.toUpperCase(),extensions:[type]}],properties:['showOverwriteConfirmation']});
      if(result.canceled||!result.filePath||extname(result.filePath).toLowerCase()!=='.'+type)return false;
      await writeFile(result.filePath,buffer);
      lastSaved=dirname(result.filePath);return true;
    }finally{saving=false;}
  });
  handle('native:folder',async()=>lastSaved?(await shell.openPath(lastSaved))==='':false);
  handle('window:zoom',factor=>{if([.8,.9,1,1.1,1.25].includes(factor))window?.webContents.setZoomFactor(factor);});
  handle('window:control',action=>{
    if(action==='minimize')window?.minimize();
    else if(action==='maximize'){if(window?.isMaximized())window.unmaximize();else window?.maximize();}
    else if(action==='close')window?.close();
    else if(action==='fullscreen')window?.setFullScreen(!window.isFullScreen());
  });
}
