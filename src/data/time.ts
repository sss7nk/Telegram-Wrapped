import type { Catalog } from './model.ts';
const oneDay = 864e5;
export function yearsInZone(catalog:Catalog,zone:string) {
  const local=clock(zone);
  const years=new Set(catalog.fixedYears);
  for(const ms of catalog.boundaryTimes)years.add(Number(local(ms).slice(0,4)));
  return [...years].filter(year=>year>=1900&&year<=2100).sort((a,b)=>b-a);
}
export function archiveBounds(catalog:Catalog,zone:string) {
  const local=clock(zone);
  const values=catalog.extrema.map((ms,i)=>ms===null?'':local(ms,i>=2).slice(0,10));
  const starts=[values[0],values[2]].filter(Boolean).sort(),ends=[values[1],values[3]].filter(Boolean).sort();
  return {start:starts[0]??'',end:ends.at(-1)??''};
}
export function clock(zone: string) {
  const formatter = new Intl.DateTimeFormat('sv-SE',{
    timeZone:zone,year:'numeric', month:'2-digit', day:'2-digit',hour:'2-digit',hourCycle:'h23',
  });
  const cache = new Map<number,string>();
  return (time:number,wall=false) => {
    if (wall || zone === 'UTC') return new Date(time).toISOString().slice(0,13);
    const minute = Math.floor(time/60000);
    let stamp = cache.get(minute);
    if (!stamp) {
      stamp = formatter.format(time).replace(' ','T');
      if (cache.size >= 24_000) cache.clear();
      cache.set(minute,stamp);
    }
    return stamp;
  };
}
export function localDay(date:Date) {
  const pad = (n:number) => String(n).padStart(2,'0');
  return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`;
}
export const utcDay = (day:string) => Date.parse(day+'T00:00:00Z');
export const shiftDay = (day:string,n:number) => new Date(utcDay(day)+n*oneDay).toISOString().slice(0,10);
export const weekdayOf = (day:string) => (new Date(utcDay(day)).getUTCDay()+6)%7;
export function streakOf(days:Iterable<string>) {
  let prev = -Infinity, run = 0, best = 0;
  for(const key of [...days].sort()) {
    const current = utcDay(key);
    run = current - prev === oneDay ? run+1 : 1;
    best = Math.max(run,best);
    prev = current;
  }
  return best;
}
export function eachDay(start:string,end:string,limit=730) {
  const count = Math.min(limit, Math.max(0,Math.round((utcDay(end)-utcDay(start))/oneDay)+1));
  return Array.from({length:count},(_,i)=>shiftDay(start,i));
}
