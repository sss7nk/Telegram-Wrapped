const { contextBridge,ipcRenderer,webUtils }=require('electron');

let subscriber=null;
window.addEventListener('dragover',event=>{
  if(event.isTrusted&&event.dataTransfer?.types.includes('Files'))event.preventDefault();
});
window.addEventListener('drop',event=>{
  if(!event.isTrusted||!event.dataTransfer?.files.length||!subscriber)return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const paths=Array.from(event.dataTransfer.files,file=>webUtils.getPathForFile(file)).filter(Boolean);
  if(paths.length) void ipcRenderer.invoke('native:drop',paths).then(files=>subscriber?.(files)).catch(()=>subscriber?.([]));
},true);

contextBridge.exposeInMainWorld('wrappedNative',Object.freeze({
  pick:kind=>ipcRenderer.invoke('native:pick',kind),
  onDrop:handler=>{subscriber=handler;return ()=>{if(subscriber===handler)subscriber=null;};},
  releaseInputs:keepMedia=>ipcRenderer.invoke('native:release',keepMedia),
  zoom:factor=>ipcRenderer.invoke('window:zoom',factor),
  save:(type,name,data)=>ipcRenderer.invoke('native:save',type,name,data),
  showSavedFolder:()=>ipcRenderer.invoke('native:folder'),
  control:action=>ipcRenderer.invoke('window:control',action),
  onState:handler=>{
    const listen=(_event,state)=>handler(state);
    ipcRenderer.on('window:state',listen);
    return ()=>ipcRenderer.removeListener('window:state',listen);
  },
}));
