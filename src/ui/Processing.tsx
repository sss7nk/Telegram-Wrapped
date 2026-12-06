import { Activity, X } from 'lucide-react';
import type { Progress } from '../data/model.ts';
import { number, translator } from './locale.ts';
import type { Language } from './locale.ts';

export default function Processing({progress,lang,cancel}:{progress:Progress;lang:Language;cancel:()=>void}) {
  const t=translator(lang);
  const phases:Record<Progress['phase'],string>={
    read:t('Читаем файлы','Reading files'),validate:t('Проверяем структуру','Checking structure'),people:t('Определяем участников','Identifying participants'),
    messages:t('Обрабатываем записи','Processing entries'),activity:t('Считаем активность','Calculating activity'),chats:t('Анализируем переписки','Analyzing chats'),
    prepare:t('Готовим истории','Preparing stories'),
    media:t('Сравниваем стикеры и GIF','Comparing stickers and GIFs'),
  };
  const percentage=progress.fraction===undefined?undefined:Math.round(progress.fraction*100);
  return <main className="center-view container">
    <article className="processing-card">
      <div className="signal-graphic" aria-hidden="true"><i/><i/><i/><Activity size={52}/></div>
      <h1>{phases[progress.phase]}</h1>
      <p>{progress.count===undefined?t('Подготавливаем данные в браузере.','Preparing data in your browser.'):
        (progress.phase==='media'?t('Ссылок на медиа в экспорте: ','Media references in export: '):t('Записей обработано: ','Entries processed: '))+number(progress.count,lang)}</p>
      <progress aria-label={phases[progress.phase]} value={percentage} max={100}/>
      {percentage!==undefined&&<span className="percent">{percentage}%</span>}
      <button className="button secondary" onClick={cancel}><X size={17}/>{t('Отменить операцию','Cancel operation')}</button>
    </article>
  </main>;
}
