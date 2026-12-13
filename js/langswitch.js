// The language switch in the corner (or the L key): EN and FR are two airports on a route, like the
// boarding passes. Switching flies the plane to the other one, leaving a lime trail, and on landing it
// turns to face back. What the switch changes is up to the caller (main.js).
import { LANGS, getLang, t } from './i18n.js';

const btn = document.getElementById('langbtn');
const trail = btn.querySelector('.trail');
const FLIGHT = 800;   // ms, matches the transition in css/uv.css

export function setupLangSwitch(change) {
  let landing;
  const settle = () => {
    const fr = getLang() === 'fr';
    btn.querySelectorAll('.code').forEach(c => c.classList.toggle('on', c.dataset.l === getLang()));
    btn.classList.toggle('back', fr);
    btn.setAttribute('aria-label', t('copy.lang'));
  };
  const next = () => {
    change(LANGS[(LANGS.indexOf(getLang()) + 1) % LANGS.length]);
    const fr = getLang() === 'fr';
    // the trail starts at the departure airport and stretches behind the plane
    trail.style.transition = 'none';
    Object.assign(trail.style, { left: fr ? '0px' : '46px', width: '0px', opacity: 1 });
    void trail.offsetWidth;
    trail.style.transition = '';
    Object.assign(trail.style, { left: fr ? '0px' : '7px', width: '39px', opacity: 0 });
    btn.classList.toggle('fr', fr);
    clearTimeout(landing);
    landing = setTimeout(settle, FLIGHT);
  };

  btn.classList.toggle('fr', getLang() === 'fr');
  settle();
  requestAnimationFrame(() => btn.classList.add('ready'));   // no flight on the first paint
  btn.addEventListener('click', next);
  addEventListener('keydown', e => { if ((e.key === 'l' || e.key === 'L') && !e.metaKey && !e.ctrlKey && !e.altKey) next(); });
}
