import { mkdir, cp, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import builder from 'electron-builder';

const base=resolve(import.meta.dirname,'..');
const stages=resolve(process.env.WRAPPED_BUILD_DIR??join(base,'.desktop-build'));
const bundle=join(stages,'app-'+Date.now());
const output=resolve(process.env.WRAPPED_RELEASE_DIR??join(base,'release'));
await mkdir(bundle,{recursive:true});
await cp(join(base,'dist'),join(bundle,'dist'),{recursive:true,filter:path=>!path.endsWith('sw.js')});
await cp(join(base,'desktop'),join(bundle,'desktop'),{recursive:true});
const manifest=JSON.parse(await (await import('node:fs/promises')).readFile(join(base,'package.json'),'utf8'));
await writeFile(join(bundle,'package.json'),JSON.stringify({
  name:'telegram-wrapped',productName:'Telegram Wrapped',version:manifest.version,description:'Private Telegram year recap',
  main:'desktop/main.cjs',author:'Telegram Wrapped contributors',license:'UNLICENSED',
},null,2));
process.env.CSC_IDENTITY_AUTO_DISCOVERY='false';
await builder.build({
  projectDir:base,prepackaged:process.env.WRAPPED_PREPACKAGED,publish:'never',targets:builder.Platform.WINDOWS.createTarget(process.argv.includes('--dir')?['dir']:['nsis','portable'],builder.Arch.x64),
  config:{appId:'org.telegramwrapped.desktop',productName:'Telegram Wrapped',electronVersion:manifest.devDependencies.electron,
    directories:{app:bundle,output,buildResources:join(base,'desktop','assets')},asar:true,npmRebuild:false,files:['dist/**','desktop/**','package.json','!**/node_modules/**'],
    ...(process.env.WRAPPED_ELECTRON_DIST?{electronDist:process.env.WRAPPED_ELECTRON_DIST}:{}),
    electronFuses:{runAsNode:false,enableNodeOptionsEnvironmentVariable:false,enableEmbeddedAsarIntegrityValidation:true,onlyLoadAppFromAsar:true,grantFileProtocolExtraPrivileges:false},
    win:{icon:join(base,'desktop','assets','icon.ico'),executableName:'TelegramWrapped',signAndEditExecutable:true,signExecutable:false},
    nsis:{oneClick:false,perMachine:false,allowElevation:false,differentialPackage:false,useZip:true,allowToChangeInstallationDirectory:true,
      createDesktopShortcut:true,createStartMenuShortcut:true,shortcutName:'Telegram Wrapped',artifactName:'TelegramWrapped-Setup.exe',
      installerIcon:join(base,'desktop','assets','icon.ico'),uninstallerIcon:join(base,'desktop','assets','icon.ico')},
    portable:{artifactName:'TelegramWrapped-Portable.exe',requestExecutionLevel:'user',useZip:true},
  },
});
