// The site's language. Any text in DATA that differs between languages is written { en, fr };
// tr() picks the current one, t('path.to.text') looks it up in DATA first.
import { DATA } from './data.js';

export const LANGS = ['en', 'fr'];
const KEY = 'gadou8-lang';

function initial() {
  try { const saved = localStorage.getItem(KEY); if (LANGS.includes(saved)) return saved; } catch { /* storage blocked */ }
  return (navigator.language || '').toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

let lang = initial();
document.documentElement.lang = lang;

export const getLang = () => lang;

export function setLang(l) {
  lang = l;
  document.documentElement.lang = l;
  try { localStorage.setItem(KEY, l); } catch { /* storage blocked: the choice lasts this visit only */ }
}

/** The current language's version of a value; values that read the same in both come back as they are. */
export const tr = v => (v && typeof v === 'object' && !Array.isArray(v) && 'en' in v ? v[lang] ?? v.en : v);

/** A text from DATA by its path, e.g. t('projects.0.points.2'). */
export const t = path => tr(path.split('.').reduce((o, k) => tr(o)?.[k], DATA)) ?? '';
