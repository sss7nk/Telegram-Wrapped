export type NativeFile={token:string;name:string;size:number;media?:boolean};
export type ImportInput=File|NativeFile;
export type SaveType='png'|'json'|'csv';
export type NativeBridge={
  pick:(kind:'file'|'folder')=>Promise<NativeFile[]|null>;
  onDrop:(handler:(files:NativeFile[])=>void)=>()=>void;
  save:(type:SaveType,name:string,data:ArrayBuffer)=>Promise<boolean>;
  showSavedFolder:()=>Promise<boolean>;
  releaseInputs:(keepMedia?:string[])=>Promise<void>;
  zoom:(factor:number)=>Promise<void>;
  control:(action:'minimize'|'maximize'|'close'|'fullscreen')=>Promise<void>;
  onState:(handler:(state:{maximized:boolean;fullscreen:boolean})=>void)=>()=>void;
};
declare global { interface Window { wrappedNative?:NativeBridge } }
