import { dayLabel } from './locale.ts';
import type { Language } from './locale.ts';
export function archiveIntervalLabel(value:string,lang:Language) {
  const match=/^(\d{4}-\d{2}-\d{2})(.*)$/.exec(value);
  return match?dayLabel(match[1],lang)+match[2]:value;
}
