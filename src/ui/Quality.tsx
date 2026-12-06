import { useState } from 'react';
import { BookOpen, Database, ListChecks } from 'lucide-react';
import type { Stats } from '../data/model.ts';
import type { Language, T } from './locale.ts';
import { dayLabel, number, translator } from './locale.ts';

export function Method({t}:{t:T}) {
  return <div className="method">
    <p>{t('Считаем обычные записи с валидной датой. Направление определяем по ID выбранного аккаунта. Служебные записи и неизвестных авторов из направлений исключаем.','Counts use regular entries with valid timestamps. Direction uses the selected account ID. Service entries and unknown senders are excluded from directional counts.')}</p>
    <p>{t('Календарь, часы и серии учитывают твои отправленные сообщения. Фильтры дат включают обе границы в выбранном часовом поясе. Даты без смещения остаются в местном времени файла.','The calendar, hourly counts and streaks use your sent messages. The date range includes both endpoints in the chosen zone. Offsetless dates retain the wall time in the file.')}</p>
    <p>{t('Ответы — переход от одного автора к другому в личном чате. Используем предыдущую реплику или указанный reply_to_message_id из предыдущей серии реплик. Интервал должен быть положительным, не превышать 48 часов и быть короче порога паузы. P90 — ранг с округлением вверх.','Replies are changes of speaker in direct chats. We use the previous entry or an explicit reply reference from the preceding turn. The interval must be positive, at most 48 hours and shorter than your gap threshold. P90 uses nearest rank.')}</p>
    <p>{t('Начало диалога засчитывается после паузы между соседними репликами с известным автором. Первую запись окна не считаем инициативой. Звонки — записи phone_call с положительной длительностью и без признаков пропуска или отмены.','A conversation starts after a qualifying gap between adjacent entries with known senders. The first entry in the window is excluded. Calls require a positive duration and no missed or cancelled status.')}</p>
    <p>{t('Слова считаем по точной форме без учёта регистра. Подписи входят в текст. Символы и составные эмодзи считаем графемами Unicode. Длительности показываем по тем записям, где есть метаданные.','Words use exact case-insensitive forms and include captions. Characters and compound emoji use Unicode graphemes. Durations cover entries with timing metadata.')}</p>
  </div>;
}
export function Quality({s,lang}:{s:Stats;lang:Language}) {
  const t=translator(lang), q=s.quality, [method,setMethod]=useState(false);
  const metrics:[string,number][]=[
    [t('Обработано файлов','Files processed'),q.files],[t('Активных чатов в выборке','Active chats in selection'),s.chats.length],
    [t('Записей прочитано','Entries read'),q.records],[t('За рамками фильтра','Filtered out'),s.excluded],
    [t('Дубликаты','Duplicates'),q.duplicates],[t('Неизвестный отправитель','Unknown sender'),q.unknown],
    [t('Некорректные даты','Invalid dates'),q.badDates],[t('Дата без часового пояса','Offsetless timestamps'),q.wallDates],
    [t('Без точного ключа для дедупликации','Missing exact deduplication key'),q.missingIds],
    [t('Голосовые и кружочки без длительности','Voice and video notes without duration'),q.missingDuration],
    [t('Служебные записи вне подсчёта','Excluded service entries'),q.service],
    [t('Звонки без подтверждения разговора','Calls without confirmed conversation'),q.missedCalls],
    [t('Некорректные записи','Malformed entries'),q.rejected],
  ];
  return <div className="quality">
    <div className="stats-card"><h3><Database size={18}/>{t('Что было в экспорте','What the export contained')}</h3>
      <p>{t('Доступные даты','Available dates')} <b>{dayLabel(s.observedStart,lang)} — {dayLabel(s.observedEnd,lang)}</b></p>
      <dl className="data-grid">{metrics.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{number(v,lang)}</dd></div>)}</dl>
    </div>
    <div className="stats-card"><h3><ListChecks size={18}/>{t('Ограничения','Coverage limits')}</h3>
      <p>{t('Итоги описывают только загруженные записи. Экспорт может не содержать часть переписок, ранние сообщения или реплики других участников публичных групп. Значение 0 показывает отсутствие подтверждённых записей нужного вида в выборке.','Results cover imported entries only. The export can omit chats, early messages or entries by other participants in public groups. A value of 0 means no matching entries are confirmed in the selection.')}</p>
      <button className="button secondary" onClick={()=>setMethod(!method)} aria-expanded={method}><BookOpen size={16}/>{t('Методика расчёта','Calculation method')}</button>{method&&<Method t={t}/>}
    </div>
  </div>;
}
