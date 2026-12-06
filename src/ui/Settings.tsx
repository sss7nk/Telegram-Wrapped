import { RotateCcw } from 'lucide-react';
import type { Stats } from '../data/model.ts';
import { translator } from './locale.ts';
import { createStories } from './storyData.ts';
import { Modal } from './kit.tsx';
import type { Prefs } from './prefs.ts';

export default function Settings({prefs,setPrefs,stats,demo,onClose,onReset,onFilters}:{prefs:Prefs;setPrefs:(p:Prefs)=>void;
  stats:Stats|null;demo:boolean;onClose:()=>void;onReset:()=>void;onFilters:()=>void}) {
  const t=translator(prefs.lang), stories=stats?createStories(stats,prefs.lang,demo):[];
  return <Modal title={t('Настройки','Settings')} t={t} onClose={onClose}>
    <div className="settings">
      <div className="form-grid">
        <label>{t('Язык','Language')}<select value={prefs.lang} onChange={e=>setPrefs({...prefs,lang:e.target.value as Prefs['lang']})}>
          <option value="ru">Русский</option><option value="en">English</option></select></label>
        <label>{t('Тема','Theme')}<select value={prefs.theme} onChange={e=>setPrefs({...prefs,theme:e.target.value as Prefs['theme']})}>
          <option value="cosmos">{t('Космос','Cosmos')}</option><option value="starfield">{t('Звёздное небо','Starfield')}</option>
          <option value="ocean">{t('Океан','Ocean')}</option><option value="berry">{t('Ягоды','Berry')}</option></select></label>
        <label>{t('Анимации','Motion')}<select value={prefs.effects} onChange={e=>setPrefs({...prefs,effects:e.target.value as Prefs['effects']})}>
          <option value="full">{t('Полные','Full')}</option><option value="low">{t('Упрощённые','Reduced')}</option><option value="off">{t('Выключены','Off')}</option></select></label>
        <label>{t('Автопереход через','Autoplay delay')}<select value={prefs.speed} onChange={e=>setPrefs({...prefs,speed:+e.target.value})}>
          {[8,14,24].map(s=><option key={s} value={s}>{s} {t('сек','sec')}</option>)}</select></label>
        {window.wrappedNative&&<label>{t('Масштаб интерфейса','Interface zoom')}<select value={prefs.zoom} onChange={e=>setPrefs({...prefs,zoom:+e.target.value})}>
          {[.8,.9,1,1.1,1.25].map(z=><option key={z} value={z}>{Math.round(z*100)}%</option>)}</select></label>}
      </div>
      <label className="check"><input type="checkbox" checked={prefs.autoplay} onChange={e=>setPrefs({...prefs,autoplay:e.target.checked})}/>{t('Включать автовоспроизведение при открытии','Start autoplay when stories open')}</label>
      <label className="check"><input type="checkbox" checked={prefs.privateCards} onChange={e=>setPrefs({...prefs,privateCards:e.target.checked})}/>{t('По умолчанию скрывать имена и чаты на карточках','Hide names and chat titles on cards by default')}</label>
      {stories.length>0&&<details className="sub-options"><summary>{t('Показываемые истории','Visible stories')}</summary><div className="checks-grid">
        {stories.filter(s=>s.layout!=='finish').map(s=><label key={s.id} className="check"><input type="checkbox" checked={!prefs.hidden.includes(s.id)}
          onChange={e=>setPrefs({...prefs,hidden:e.target.checked?prefs.hidden.filter(x=>x!==s.id):[...prefs.hidden,s.id]})}/>{s.title}</label>)}
      </div></details>}
      <p className="muted">{t('Переписки и расчёты хранятся в оперативной памяти вкладки. Между посещениями сохраняются только настройки интерфейса.','Chats and results live in the tab’s memory. Only display settings persist between visits.')}</p>
      <div className="buttons">{stats&&<button className="button secondary" onClick={onFilters}>{t('Настройки анализа','Analysis settings')}</button>}
        <button className="button danger" onClick={onReset}><RotateCcw size={17}/>{t('Сбросить все данные','Clear all data')}</button></div>
    </div>
  </Modal>;
}
