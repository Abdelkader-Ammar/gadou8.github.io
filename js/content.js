// Writes the chapter text into the page from DATA.
import { DATA } from './data.js';
import { pad, esc } from './util.js';

const chips = list => `<div class="chips">${list.map(t => `<span>${esc(t)}</span>`).join('')}</div>`;
const points = (list, cls = '') => `<ul class="points ${cls}">${list.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
const $ = id => document.getElementById(id);

export function renderContent() {
  const edu = DATA.education.map((e, i) => ({ ...e, i }));
  const schools = edu.filter(e => e.kind !== 'Certification');
  const certs = edu.filter(e => e.kind === 'Certification');

  // 02: degree and diploma, one per screen
  $('edu-entries').innerHTML = schools.map((e, n) => `
    <article class="entry" data-i="${e.i}"><div class="card">
      <div class="label"><b>02</b> · Entry ${pad(n + 1)} · ${esc(e.kind)} · ${esc(e.city)}</div>
      <h3>${esc(e.title)}</h3>
      <div class="org">${esc(e.org)}</div>
      <dl class="pf">
        <div><dt>Validity</dt><dd>${esc(e.when)}</dd></div>
        <div><dt>Place</dt><dd>${esc(e.city)}</dd></div>
      </dl>
    </div></article>`).join('');

  // 02: the certifications, all on one screen
  $('cert-list').innerHTML = certs.map(e => `
    <li data-i="${e.i}">
      <span class="code">${esc(e.stamp.big)}</span>
      <div><h4>${esc(e.title)}</h4><div class="org">${esc(e.org)} · ${esc(e.when)}</div></div>
    </li>`).join('');

  // 03: one card per flight on the horizontal track
  $('exp-track').innerHTML = DATA.experience.map((x, i, all) => `
    <article class="xcard card" data-i="${i}">
      <div class="label">Flight ${pad(i + 1)}/${pad(all.length)} · ${esc(x.company)} · TUN → ${esc(x.code)}</div>
      <h2>${esc(x.role)}</h2>
      <div class="when">${esc(x.when)}</div>
      ${points(x.notes)}
    </article>`).join('');
  $('exp-meter').innerHTML = DATA.experience.map(() => '<i></i>').join('');

  // 04
  $('proj-list').innerHTML = DATA.projects.map((p, i) => `
    <article class="proj" data-i="${i}"><div class="card">
      <div class="label"><b>04</b> · Project ${pad(i + 1)} · ${esc(p.code)}</div>
      <h3>${esc(p.title)}</h3>
      ${points(p.points, 'arrows')}
      ${chips(p.stack)}
    </div></article>`).join('');

  // 05: contact links; buttons without a target yet stay hidden
  const { email, cv, github } = DATA.links;
  $('contact-btns').innerHTML = [
    email && `<a class="btn lime" href="mailto:${esc(email)}">Email me</a>`,
    github && `<a class="btn${email ? '' : ' lime'}" href="${esc(github)}" target="_blank" rel="noopener">GitHub</a>`,
    cv && `<a class="btn" href="${esc(cv)}" download>Download CV</a>`,
  ].filter(Boolean).join('') + (email ? `<p class="mail">${esc(email)}</p>` : '');

  // mailto only works when a mail app is set up, so the button also copies the address and says so
  const mailBtn = document.querySelector('#contact-btns a[href^="mailto:"]');
  if (mailBtn) mailBtn.addEventListener('click', () => {
    if (navigator.clipboard) navigator.clipboard.writeText(email).catch(() => {});
    mailBtn.textContent = 'Copied · ' + email;
    clearTimeout(mailBtn._t);
    mailBtn._t = setTimeout(() => { mailBtn.textContent = 'Email me'; }, 2600);
  });
}
