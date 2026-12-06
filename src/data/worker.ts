import { analyze } from './analyze.ts';
import { ImportError, mergeExports, readExports } from './import.ts';
import type { Catalog, Dataset, Progress, Query, Stats } from './model.ts';
import type { ImportInput } from '../platform/types.ts';
import type { FolderMedia } from './media.ts';

export type Request =
  | {id:number;type:'import';files:ImportInput[];media?:FolderMedia}
  | {id:number;type:'append';files:ImportInput[];media?:FolderMedia;owner:string}
  | {id:number;type:'cancel'}
  | {id:number;type:'demo';year:number}
  | {id:number;type:'analyze';query:Query}
  | {id:number;type:'text';query:Query};
export type Response =
  | {id:number;type:'progress';progress:Progress}
  | {id:number;type:'catalog';catalog:Catalog}
  | {id:number;type:'result';stats:Stats}
  | {id:number;type:'text';text:string}
  | {id:number;type:'cancelled'}
  | {id:number;type:'error';code:string;file?:string};

let data:Dataset|null=null;
const memory=new Map<string,{stats:Stats;text:string}>();
let busy=false, controller:AbortController|null=null;
self.onmessage=async(e:MessageEvent<Request>)=>{
  const request=e.data;
  if(request.type==='cancel'){controller?.abort();return;}
  if(busy)return;
  busy=true;
  const {id}=request;
  const send=(response:Omit<Response,'id'>&Record<string,unknown>)=>self.postMessage({...response,id});
  const report=(progress:Progress)=>send({type:'progress',progress});
  try {
    if(request.type==='import'||request.type==='demo'||request.type==='append') {
      controller=new AbortController();
      const files=request.type==='demo'?[(await import('./demo.ts')).demoFile(request.year)]:request.files;
      const result=await readExports(files,report,controller.signal,request.type==='demo'?undefined:request.media);
      data=request.type==='append'&&data?mergeExports(data,result,request.owner):result;
      memory.clear();
      send({type:'catalog',catalog:data.catalog});
      return;
    }
    if(!data)throw new Error();
    const key=JSON.stringify(request.query);
    let entry=memory.get(key);
    if(!entry) {
      let text='';
      const stats=analyze(data,request.query,report,v=>{text=v;});
      entry={stats,text};
      if(memory.size>=4)memory.delete(memory.keys().next().value!);
      memory.set(key,entry);
    }
    if(request.type==='text')send({type:'text',text:entry.text});
    else send({type:'result',stats:entry.stats});
  }catch(error){
    if(controller?.signal.aborted)send({type:'cancelled'});
    else if(error instanceof ImportError)send({type:'error',code:error.code,file:error.file});
    else send({type:'error',code:'unexpected'});
  }finally{controller=null;busy=false;}
};
