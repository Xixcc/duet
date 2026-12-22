import type { Lang } from '../meta/save';
import { en } from './en';
import { tr, type Dict } from './tr';

const DICTS: Record<Lang, Dict> = { tr, en };

export let t: Dict = en;
export let lang: Lang = 'en';

export function deviceLang(): Lang {
  const list = navigator.languages?.length ? navigator.languages : [navigator.language];
  return list[0]?.toLowerCase().startsWith('tr') ? 'tr' : 'en';
}

export function setLang(l: Lang): void {
  lang = l;
  t = DICTS[l];
  document.documentElement.lang = l;
}

export const num = (n: number): string => Math.round(n).toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US');
export const num1 = (n: number): string => n.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
