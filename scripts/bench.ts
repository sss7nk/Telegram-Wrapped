import { mkdtemp, rm, openAsBlob, createWriteStream } from 'node:fs';
import { promisify } from 'node:util';
import { once } from 'node:events';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { readExports } from '../src/data/import.ts';
import { analyze, defaultQuery } from '../src/data/analyze.ts';

const directory=await promisify(mkdtemp)(join(process.env.WRAPPED_TEST_DIR??tmpdir(),'wrapped-bench-'));
try{
  const args=process.argv.slice(2).filter(s=>/^\d+$/.test(s)).map(Number);
  for(const size of args.length?args:[10000,100000,1000000]){
    const path=join(directory,'synthetic-'+size+'.json'), stream=createWriteStream(path);
    stream.write('{"personal_information":{"user_id":1,"first_name":"Demo"},"chats":{"list":[{"type":"personal_chat","id":2,"name":"Fictional peer","messages":[');
    for(let i=0;i<size;) {
      const rows:string[]=[];
      const cutoff=Math.min(size,i+5000);
      for(;i<cutoff;i++)rows.push((i?',':'')+JSON.stringify({id:i+1,type:'message',from_id:i%2?'user2':'user1',
        date_unixtime:String(1704067200+i*30),text:i%5?'synthetic sample words':'Проверка размера ✨',...(i%59===0?{media_type:'voice_message',duration_seconds:12}:null)}));
      if(!stream.write(rows.join('')))await once(stream,'drain');
    }
    stream.end(']}]}}');await once(stream,'finish');
    const file=new File([await openAsBlob(path)],'synthetic.json');
    const start=performance.now();const data=await readExports([file]);const imported=performance.now();
    const s=analyze(data,{...defaultQuery(2024),zone:'UTC',owner:'user1'});const done=performance.now();
    if(data.catalog.quality.records!==size||s.sent!==Math.ceil(size/2)) throw new Error('Unexpected counts');
    console.log(JSON.stringify({size,bytes:file.size,processed:data.catalog.quality.records,sent:s.sent,
      importMs:Math.round(imported-start),analysisMs:Math.round(done-imported),maxRssMiB:Math.round(process.resourceUsage().maxRSS/1024)}));
    if(process.env.WRAPPED_KEEP_LARGE&&size===1000000) {
      const {copyFile}=await import('node:fs/promises');
      await copyFile(path,resolve(process.env.WRAPPED_KEEP_LARGE));
    }
  }
}finally{await promisify(rm)(directory,{recursive:true,force:true});}
