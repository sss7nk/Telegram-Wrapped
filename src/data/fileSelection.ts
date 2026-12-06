import { attachmentPath } from './media.ts';
import type { FolderMedia } from './media.ts';

export function selectFolderFiles(files:readonly File[]) {
  const relative=(f:File)=>f.webkitRelativePath||f.name;
  const isJson=(f:File)=>/\.json$/i.test(f.name) && !/(^|\/)lists\//i.test(relative(f));
  const candidates=files.filter(isJson);
  const known=candidates.filter(f=>/^(result|messages)(?:[\s_-][\d()-]+)?\.json$/i.test(f.name));
  if(known.length)return known;
  if(candidates.length)return candidates.filter(f=>!/^other_data\.json$/i.test(f.name));
  return files.filter(f=>/^(export_results|messages)\.html?$/i.test(f.name)).slice(0,1);
}
export function folderMedia(files:readonly File[], exports:readonly File[]):FolderMedia {
  return {
    exportPaths:exports.map(file=>file.webkitRelativePath),
    attachments:files.flatMap(file=>{
      const path=attachmentPath(file.webkitRelativePath);
      return path?[{path,file}]:[];
    }),
  };
}
