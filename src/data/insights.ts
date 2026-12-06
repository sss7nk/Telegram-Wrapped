import type { ChatStats, Pair, Stats } from './model.ts';
import { shiftDay, utcDay, weekdayOf } from './time.ts';
import { bump, rank } from './text.ts';

export type Insight={id:string;ru:string;en:string;value:number;detail:string;priority:number;chat?:string};
export type PeriodLeader={period:string;key:string;name:string;messages:number};
export type Insights={
  hour:Pair|null; week:Pair|null; longestGap:number; weekday:number; weekend:number;
  short:number; long:number; questions:number; exclamations:number; newYear:Pair|null;
  monthly:PeriodLeader[]; yearly:PeriodLeader[]; returns:{key:string;name:string;days:number;day:string}[];
  growth:{key:string;name:string;first:number;second:number;delta:number}|null;
  chatDay:{key:string;name:string;day:string;messages:number}|null; outliers:Pair[];
  yearlyHabits:{year:string;sent:number;night:number;voice:number;peakHour:number}[];
};

export type PersonInput={info:Pick<ChatStats,'key'|'name'|'kind'>;monthly:Map<string,number>;yearly:Map<string,number>;
  days:Map<string,number>;halves:[number,number];returning:{days:number;day:string}|null};
export function createInsights() {
  const hour=new Map<string,number>(),weeks=new Map<string,number>(),newYears=new Map<string,number>();
  const habits=new Map<string,{sent:number;night:number;voice:number;hours:number[]}>();
  const monthly=new Map<string,PeriodLeader>(),yearly=new Map<string,PeriodLeader>();
  const returns:Insights['returns']=[];
  let growth:Insights['growth']=null, chatDay:Insights['chatDay']=null;
  let short=0,long=0,questions=0,exclamations=0,weekend=0,weekday=0;
  let lastDay='',lastWeek='',lastWeekday=0;
  return {
    outgoing(stamp:string,text:string,characters:number,night:boolean,voice:boolean) {
      const day=stamp.slice(0,10), key=day.slice(0,4), h=Number(stamp.slice(11,13));
      let year=habits.get(key);
      if(!year){year={sent:0,night:0,voice:0,hours:Array<number>(24).fill(0)};habits.set(key,year);}
      year.sent++;year.night+=Number(night);year.voice+=Number(voice);year.hours[h]++;
      bump(hour,stamp);
      if(day!==lastDay){lastDay=day;lastWeekday=weekdayOf(day);lastWeek=shiftDay(day,-lastWeekday);}
      bump(weeks,lastWeek);
      if(lastWeekday>=5)weekend++;else weekday++;
      if(day.endsWith('12-31')&&h>=22)bump(newYears,key);
      else if(day.endsWith('01-01')&&h<6)bump(newYears,String(Number(key)-1));
      if(text){short+=Number(characters<=20);long+=Number(characters>=200);questions+=Number(/[?？]/u.test(text));exclamations+=Number(/[!！]/u.test(text));}
    },
    person({info,monthly:byMonth,yearly:byYear,days,halves,returning}:PersonInput){
      if(info.kind!=='personal')return;
      for(const [map,values] of [[monthly,byMonth],[yearly,byYear]] as const) {
        for(const [period,messages] of values){
          const past=map.get(period);
          if(!past||messages>past.messages||messages===past.messages&&info.key<past.key)map.set(period,{period,key:info.key,name:info.name,messages});
        }
      }
      const [first,second]=halves,delta=second-first;
      if(first>=10&&delta>=10&&(!growth||delta>growth.delta))growth={key:info.key,name:info.name,first,second,delta};
      if(returning)returns.push({key:info.key,name:info.name,...returning});
      const best=rank(days,1)[0];
      if(best&&(!chatDay||best[1]>chatDay.messages))chatDay={key:info.key,name:info.name,day:best[0],messages:best[1]};
    },
    finish(days:Map<string,number>):Insights {
      const keys=[...days.keys()].sort(), nonzero=[...days.values()].sort((a,b)=>a-b);
      let longestGap=0;
      for(let i=1;i<keys.length;i++)longestGap=Math.max(longestGap,Math.round((utcDay(keys[i])-utcDay(keys[i-1]))/864e5)-1);
      const median=nonzero[Math.floor(nonzero.length/2)]??0;
      const outliers=keys.length>=10?rank(days,10).filter(([,n])=>n>=10&&n>=median*3):[];
      return {hour:rank(hour,1)[0]??null,week:rank(weeks,1)[0]??null,newYear:rank(newYears,1)[0]??null,
        longestGap,weekday,weekend,short,long,questions,exclamations,monthly:[...monthly.values()].sort((a,b)=>a.period.localeCompare(b.period)),
        yearly:[...yearly.values()].sort((a,b)=>a.period.localeCompare(b.period)),
        returns:returns.sort((a,b)=>b.days-a.days||a.key.localeCompare(b.key)).slice(0,20),growth,chatDay,outliers,
        yearlyHabits:[...habits].sort(([a],[b])=>a.localeCompare(b)).map(([year,v])=>({year,sent:v.sent,night:v.night,voice:v.voice,peakHour:v.hours.indexOf(Math.max(...v.hours))}))};
    },
  };
}

export function interestingFacts(stats:Stats):Insight[] {
  const v=stats.insights;
  const rows:Insight[]=[];
  if(v.newYear&&v.newYear[1]>=5)rows.push({id:'new-year',ru:'Новогодняя ночь',en:'New Year’s night',value:v.newYear[1],detail:v.newYear[0]+' → '+(Number(v.newYear[0])+1),priority:8});
  if(v.hour&&v.hour[1]>=15)rows.push({id:'peak-hour',ru:'Час на максимуме',en:'Peak hour',value:v.hour[1],detail:v.hour[0].replace('T',' · ')+':00',priority:6});
  if(v.outliers[0])rows.push({id:'outlier',ru:'День, который выбился из ритма',en:'A day outside the rhythm',value:v.outliers[0][1],detail:v.outliers[0][0],priority:7});
  if(v.longestGap>=14&&stats.active>=3)rows.push({id:'long-gap',ru:'Самая длинная пауза',en:'The longest pause',value:v.longestGap,detail:'',priority:4});
  if(v.growth)rows.push({id:'growth',ru:'Переписка набрала обороты',en:'A chat picked up pace',value:v.growth.delta,detail:v.growth.name,priority:7,chat:v.growth.key});
  return rows.sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id));
}
