import type { Insights } from './insights.ts';
import type { Attachment, AttachmentRank } from './media.ts';
export const kinds = ['personal','group','channel','bot','saved','other'] as const;
export type Kind = typeof kinds[number];
export const scopes = ['personal','privateGroup','publicGroup','privateChannel','publicChannel','bot','saved','other','left'] as const;
export type Scope=typeof scopes[number];
export type Chat = { key: string; name: string; kind: Kind; type: string; scope: Exclude<Scope,'left'>; left: boolean };
export type RowExtra={edited?:number;forwarded?:true;sticker?:string;domains?:string[];reactions?:[string,number][];music?:true;unconfirmedCall?:true;attachment?:Attachment};
export type Visibility='own'|'multiple'|'confirmed'|'unknown';
export type ProfileStory={time:number;wall:boolean};
export type Row = {
  id: string | null; sender: string | null; time: number; wall: boolean;
  text: string; media: string; duration: number | null; reply: string | null; call: boolean; service: boolean; extra?:RowExtra;
};
export type Quality = {
  files: number; records: number; duplicates: number; rejected: number; service: number;
  unknown: number; badDates: number; wallDates: number; missingDuration: number; missedCalls: number; missingIds: number;
};
export type Catalog = {
  owner: string | null; participants: { id: string; name: string }[]; chats: Chat[];
  quality: Quality; years: number[]; fixedYears:number[]; boundaryTimes:number[]; extrema:[number|null,number|null,number|null,number|null];
  first: number | null; last: number | null;
};
export type Dataset = { catalog: Catalog; stories:ProfileStory[]|null; chats: Map<string, { info: Chat; rows: Row[] }> };
export type Progress = { phase: 'read'|'validate'|'media'|'people'|'messages'|'activity'|'chats'|'prepare'; count?: number; fraction?: number };
export type Query = {
  owner: string; start: string; end: string; zone: string; excludedKinds: Kind[];
  excludedScopes:Scope[]; confirmedGroups:string[]; ownerOnly:boolean;
  excludedChats: string[]; only: string; nightStart: number; nightEnd: number;
  pauseHours: number; stopWords: string; useStopWords: boolean; profanity: boolean;
};
export type Pair = [string,number];
export type Duration = { count: number; timed: number; seconds: number; min: number | null; max: number; maxDay:string; bins:number[] };
export type TextDetail={letters:Pair[];punctuation:Pair[];symbols:Pair[];digits:Pair[];expressions:Pair[]|null;
  distinctWords:number;emojiMessages:number;lines:number;whitespace:number;yearVocabulary:{year:string;distinct:number;top:Pair[]}[]};
export type Reply = { count: number; median: number | null; p90: number | null; explicit: number };
export type ChatStats = Chat & {
  sent: number; other: number; unknown: number; active: number; streak: number; first: string; best: Pair | null;
  firstAvailable:string; visibility:Visibility; byYear:Record<string,number>; bestWeek:Pair|null;
  days: Record<string,number>; months: Record<string,number>; mine: Duration[]; theirs: Duration[];
  calls: Duration; reply: { mine: Reply; theirs: Reply }; starts: [number,number];
  words: Pair[]; emoji: Pair[]; theirWords: Pair[]; theirEmoji: Pair[];
};
export type Half = { sent: number; voice: number; active: number; people: number };
export type Stats = {
  archiveDays:Record<string,number>; insights:Insights; textDetail:TextDetail; query: Query; owner: string; sent: number; received: number; groupOthers: number; others: number; unknown: number;
  chats: ChatStats[]; people: ChatStats[]; groups: ChatStats[];
  categories: Record<Kind,number>; scopes:Record<Scope,number>; byYear:Record<string,number>;
  more:{stories:number|null; replies:number; forwarded:number; edited:number; links:number; music:number; domains:Pair[]; stickers:Pair[]; reactions:Pair[]|null; newPeople:number}; days: Record<string,number>; months: Record<string,number>;
  hour: number[]; weekday: number[]; bestDay: Pair | null; bestMonth: Pair | null; active: number; streak: number; night: number;
  voice: Duration; video: Duration; calls: Duration; media: Pair[]; words: Pair[]; emoji: Pair[];
  gallery: AttachmentRank[];
  profanity: Pair[]; profanityMonths: Record<string,number>; characters: number; wordCount: number; textCount: number;
  longest: { day: string; characters: number; words: number } | null;
  reply: { mine: Reply; theirs: Reply }; starts: [number,number]; halves: [Half,Half]; quality: Quality;
  observedStart: string; observedEnd: string; excluded: number;
};
