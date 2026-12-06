import type { Pair, Query, TextDetail } from './model.ts';
const stop = 'и в во не что он на я с со как а то все всё она так его но да ты к у же вы за бы по только ее её мне было вот от меня еще ещё нет о из ему теперь когда даже ну ли если или уже для где мы они был быть это такой тут там этот этих чем до про без при над под ни очень себе тебя вообще you a an the i to in on and or is it that this of me my your for he she our are be but with we they was were at so do not as no yes have has just can what all then will if would from really'.split(' ');
const profanity = new Set('блядь блять бля хуй хуя хули нахуй похуй пизда пиздец пизду ебать ебись ёбаный ебаный заебал заебала заебись дохуя fuck fucking fucked shit bullshit asshole motherfucker bitch'.split(' '));
const splitter = new Intl.Segmenter('und',{granularity:'grapheme'});
const wordPattern = /\p{L}[\p{L}\p{M}]*(?:[’'-]\p{L}[\p{L}\p{M}]*)*/gu;
const emojiCandidate = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u;
const explicitText = /\ufe0e/u;
const nonAscii = /[^\u0020-\u007e]/;
export const bump = (m:Map<string,number>,k:string,by=1) => m.set(k,(m.get(k)??0)+by);
export const rank = (m:Map<string,number>,n=20): Pair[] =>
  [...m].sort((a,b)=>b[1]-a[1] || (a[0]<b[0]?-1:Number(a[0]>b[0]))).slice(0,n);
export const tally = () => ({words:new Map<string,number>(),emoji:new Map<string,number>()});
export function createTextDetail(multipleYears:boolean) {
  const letters=new Map<string,number>(),punctuation=new Map<string,number>(),symbols=new Map<string,number>(),digits=new Map<string,number>();
  const years=new Map<string,Map<string,number>>();
  let expressions:Map<string,number>|null=new Map();
  let emojiMessages=0, lines=0, whitespace=0;
  const classify=(g:string)=>{
    const point=g.codePointAt(0)!;
    if(g==='\n'||g==='\r'||g==='\r\n')lines++;
    if(point<128){
      if(point>=65&&point<=90||point>=97&&point<=122)bump(letters,g.toLowerCase());
      else if(point>=48&&point<=57)bump(digits,g);
      else if(/\s/u.test(g))whitespace++;
      else if(/\p{P}/u.test(g))bump(punctuation,g);
      else if(/\p{S}/u.test(g))bump(symbols,g);
    }else if(/^\p{L}/u.test(g))bump(letters,g.toLowerCase().normalize());
    else if(/^\p{Nd}/u.test(g))bump(digits,g);
    else if(/^\p{P}/u.test(g))bump(punctuation,g);
    else if(/^\s/u.test(g))whitespace++;
    else if(/^\p{S}/u.test(g))bump(symbols,g);
  };
  return {
    addChar:classify, emoji:()=>emojiMessages++,
    word(word:string,year:string){if(multipleYears){
      let tally=years.get(year);if(!tally){tally=new Map();years.set(year,tally);}
      bump(tally,word);
    }},
    expression(phrase:string){
      if(!expressions)return;
      if(expressions.size>=64_000&&!expressions.has(phrase)){expressions=null;return;}
      bump(expressions,phrase);
    },
    result(distinctWords:number):TextDetail {
      return {letters:rank(letters,40),punctuation:rank(punctuation,40),symbols:rank(symbols,40),digits:rank(digits,24),
        expressions:expressions?rank(expressions,24).filter(([,n])=>n>=3):null, distinctWords,emojiMessages,lines,whitespace,
        yearVocabulary:[...years].sort(([a],[b])=>a.localeCompare(b)).map(([year,map])=>({year,distinct:map.size,top:rank(map,10)}))};
    },
  };
}
export function createTextAnalyzer(q: Query) {
  const skips = new Set([...(q.useStopWords?stop:[]),...q.stopWords.toLowerCase().normalize().split(/[\s,;]+/)]);
  return (value:string,target:ReturnType<typeof tally>,banned?:Map<string,number>,detail?:ReturnType<typeof createTextDetail>,year='') => {
    let count = 0, characters = value.length, hit = 0;
    const base=value.toLowerCase().normalize();
    let previous='',older='',end=0,usesEmoji=false;
    for(const word of base.matchAll(wordPattern)) {
      const term=word[0];
      count++;
      if(profanity.has(term)){
        if(banned){bump(banned,term);hit++;}
        previous='';older='';
      }else{
        if(term.length>1&&!skips.has(term)){bump(target.words,term);detail?.word(term,year);}
        if(detail&&term.length<=26){
          if(!/^\s+$/u.test(base.slice(end,word.index))){previous='';older='';}
          if(previous&&!skips.has(previous)&&!skips.has(term))detail.expression(previous+' '+term);
          if(older&&!skips.has(older)&&!skips.has(term))detail.expression(older+' '+previous+' '+term);
          older=previous;previous=term;
        }else{previous='';older='';}
      }
      end=word.index+term.length;
    }
    if (nonAscii.test(value)) {
      characters = 0;
      const hasEmoji = emojiCandidate.test(value);
      for(const {segment} of splitter.segment(value)) {
        characters++;
        if(hasEmoji&&emojiCandidate.test(segment)&&!explicitText.test(segment)){bump(target.emoji,segment);usesEmoji=true;}
        else detail?.addChar(segment);
      }
    }else if(detail)for(const char of value)detail.addChar(char);
    if(usesEmoji)detail?.emoji();
    return {count,characters,hit};
  };
}
