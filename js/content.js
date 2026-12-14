// Writes the chapter text into the page from DATA. The markup is built once; every piece of text in it
// carries data-t="path in DATA", and fillText() writes those in the current language (again on a switch).
import { DATA } from './data.js';
import { esc } from './util.js';
import { t, tr } from './i18n.js';

const $ = id => document.getElementById(id);
const T = (path, tag = 'span', cls = '') => `<${tag}${cls ? ` class="${cls}"` : ''} data-t="${path}"></${tag}>`;
const chips = (path, list) => `<div class="chips">${list.map((_, k) => T(`${path}.${k}`)).join('')}</div>`;
const points = (path, n, cls = '') => `<ul class="points ${cls}">${Array.from({ length: n }, (_, k) => T(`${path}.${k}`, 'li')).join('')}</ul>`;

export function renderContent() {
  // 01: the holder
  $('holder-card').innerHTML = `
    ${T('copy.holder.title', 'h2')}
    ${T('copy.holder.text', 'p')}
    <dl class="facts">${DATA.copy.holder.facts.map((_, k) => T(`copy.holder.facts.${k}.0`, 'dt') + T(`copy.holder.facts.${k}.1`, 'dd')).join('')}</dl>`;

  const edu = DATA.education.map((e, i) => ({ ...e, i }));
  const schools = edu.filter(e => e.kind !== 'Certification');
  const certs = edu.filter(e => e.kind === 'Certification');

  // 02: degree and diploma, one per screen
  $('edu-entries').innerHTML = schools.map((e, n) => `
    <article class="entry" data-i="${e.i}"><div class="card">
      ${T(`education.${e.i}.title`, 'h3')}
      ${T(`education.${e.i}.org`, 'div', 'org')}
      <dl class="pf">
        <div>${T('copy.validity', 'dt')}${T(`education.${e.i}.when`, 'dd')}</div>
        <div>${T('copy.place', 'dt')}<dd>${esc(e.city)}</dd></div>
      </dl>
    </div></article>`).join('');

  // 02: the certifications, all on one screen
  $('cert-list').innerHTML = certs.map(e => `
    <li data-i="${e.i}">
      <span class="code">${esc(e.stamp.big)}</span>
      <div><h4>${esc(e.title)}</h4><div class="org">${esc(e.org)}, ${T(`education.${e.i}.when`)}</div></div>
    </li>`).join('');

  // 03: one card per flight on the horizontal track
  $('exp-track').innerHTML = DATA.experience.map((x, i, all) => `
    <article class="xcard card" data-i="${i}">
      ${T(`experience.${i}.role`, 'h2')}
      <div class="when">${T(`experience.${i}.when`)}, ${esc(x.city[0] + x.city.slice(1).toLowerCase())}</div>
      ${T(`experience.${i}.text`, 'p', 'xtext')}
    </article>`).join('');
  $('exp-meter').innerHTML = DATA.experience.map(() => '<i></i>').join('');

  // 04
  $('proj-list').innerHTML = DATA.projects.map((p, i) => `
    <article class="proj" data-i="${i}"><div class="card">
      ${T(`projects.${i}.title`, 'h3')}
      ${points(`projects.${i}.points`, tr(p.points).length)}
      ${chips(`projects.${i}.stack`, p.stack)}
      ${p.repo ? `<a class="repo" href="${esc(p.repo)}" target="_blank" rel="noopener" data-t="copy.repo"></a>` : ''}
    </div></article>`).join('');

  // 05: the contact chapter; buttons without a target yet stay hidden
  const { email, cv, github } = DATA.links;
  $('contact-btns').innerHTML = [
    email && `<a class="btn lime" href="mailto:${esc(email)}" data-t="copy.contact.email"></a>`,
    github && `<a class="btn${email ? '' : ' lime'}" href="${esc(github)}" target="_blank" rel="noopener">GitHub</a>`,
    cv && `<a class="btn" id="cv-btn" href="${esc(tr(cv))}" download data-t="copy.contact.cv"></a>`,
  ].filter(Boolean).join('') + (email ? `<p class="mail">${esc(email)}</p>` : '');

  // mailto only works when a mail app is set up, so the button also copies the address and says so
  const mailBtn = document.querySelector('#contact-btns a[href^="mailto:"]');
  if (mailBtn) mailBtn.addEventListener('click', () => {
    if (navigator.clipboard) navigator.clipboard.writeText(email).catch(() => {});
    mailBtn.textContent = t('copy.contact.copied');
    clearTimeout(mailBtn._t);
    mailBtn._t = setTimeout(() => { mailBtn.textContent = t('copy.contact.email'); }, 2600);
  });

  fillText();
}

/** Writes every data-t text in the current language. */
export function fillText() {
  document.querySelectorAll('[data-t]').forEach(el => {
    // *word* in DATA marks a keyword: written as <strong>, styled in base.css
    el.textContent = '';
    String(t(el.dataset.t)).split(/\*([^*]+)\*/).forEach((part, k) => {
      if (!part) return;
      if (k % 2) { const b = document.createElement('strong'); b.textContent = part; el.append(b); }
      else el.append(part);
    });
    delete el.dataset.split;   // headings are split into glyphs for their entrance (reveal.js): split again
  });
  // the CV in the site's language
  const cvBtn = document.getElementById('cv-btn');
  if (cvBtn) cvBtn.href = tr(DATA.links.cv);
}
