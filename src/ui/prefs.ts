import type { Language } from './locale.ts';
export type Prefs={lang:Language;theme:'cosmos'|'ocean'|'berry'|'starfield';effects:'full'|'low'|'off';speed:number;autoplay:boolean;hidden:string[];privateCards:boolean;zoom:number};
export const prefKey='wrapped-display-v1';
export const defaultPrefs:Prefs={lang:'ru',theme:'cosmos',effects:'full',speed:14,autoplay:false,hidden:[],privateCards:true,zoom:1};
export function loadPrefs():Prefs {
  try {
    const saved=JSON.parse(localStorage.getItem(prefKey)??'{}');
    return {...defaultPrefs,lang:saved.lang==='en'?'en':'ru',theme:['ocean','berry','starfield'].includes(saved.theme)?saved.theme:'cosmos',
      effects:['low','off'].includes(saved.effects)?saved.effects:'full',privateCards:saved.privateCards!==false,
      speed:[8,14,24].includes(saved.speed)?saved.speed:14,autoplay:saved.autoplay===true,zoom:[.8,.9,1,1.1,1.25].includes(saved.zoom)?saved.zoom:1};
  } catch {return defaultPrefs;}
}
export function savePrefs(p:Prefs) {
  const {lang,theme,effects,speed,autoplay,privateCards,zoom}=p;
  try {localStorage.setItem(prefKey,JSON.stringify({lang,theme,effects,speed,autoplay,privateCards,zoom}));} catch {}
}
