/* De app op je beginscherm, in je Dock of tussen je bladwijzers zetten.

   Wat kan, verschilt per apparaat en browser. installSoort() kiest:
   - 'knop'       de browser kan de app zelf installeren (Chrome en Edge, ook op Android)
   - 'ios'        iPhone/iPad: uitleg met Deel → Zet op beginscherm
   - 'dock'       Safari op de Mac (17 of nieuwer): uitleg met Archief → Voeg toe aan Dock
   - 'bladwijzer' andere browsers op een computer: uitleg met Cmd/Ctrl + D
                  (een website mag zelf geen bladwijzer maken)
   - null         hier kan niets

   Er zijn twee plekken: het blokje op het startscherm (renderInstall) en een melding na een
   tijdje oefenen (misschienInstallMelding). Op een computer kunnen we niet zien of iemand een
   bladwijzer heeft gemaakt. Daarom kun je het blokje daar wegklikken; dan blijven blokje en melding weg. */
import { NAAM, INSTALL_MELDING_NA_MINUTEN, INSTALL_MELDING_OPNIEUW_NA_DAGEN } from './config.js';
import { $, esc } from './scherm.js';
import { apparaatInstelling, zetApparaatInstelling } from './opslag.js';

/* ---------- welk apparaat, welke browser? (nav = navigator) ---------- */
const isIOS = nav => /iphone|ipad|ipod/i.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
export const isComputer = nav => !isIOS(nav) && !/android|mobi/i.test(nav.userAgent);
export const isMac = nav => /mac/i.test(nav.platform || nav.userAgent);
export function installSoort(nav, heeftKnop) {
  if (heeftKnop) return 'knop';
  if (isIOS(nav)) return 'ios';
  if (!isComputer(nav)) return null;
  const safari = /Version\/(\d+).*Safari\//.exec(nav.userAgent);
  if (isMac(nav) && safari && +safari[1] >= 17 && !/Chrome|Chromium|Edg|OPR/.test(nav.userAgent)) return 'dock';
  return 'bladwijzer';
}

const appGestart = Date.now();
let installEvt = null, meldingGetoond = false;
const soort = () => installSoort(navigator, !!installEvt);
const isGeinstalleerd = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isWeggeklikt = () => isComputer(navigator) && apparaatInstelling('installWeg');
const toetsen = () => `<kbd>${isMac(navigator) ? 'Cmd ⌘' : 'Ctrl'}</kbd> + <kbd>D</kbd>`;
const klikWeg = () => { zetApparaatInstelling('installWeg', true); renderInstall(); };

/* Eén keer aanroepen bij het starten van de app */
export function startInstalleren() {
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; renderInstall(); });
  window.addEventListener('appinstalled', () => { installEvt = null; klikWeg(); });
}
async function installeer() {
  const evt = installEvt;
  if (!evt) return;
  evt.prompt(); await evt.userChoice;
  installEvt = null; renderInstall();
}

/* ---------- blokje op het startscherm ---------- */
export function renderInstall() {
  const box = $('#install');
  if (!box) return;
  const s = soort(), computer = isComputer(navigator);
  if (!s || isGeinstalleerd() || isWeggeklikt()) { box.innerHTML = ''; return; }
  const titel = computer ? `Zet ${esc(NAAM)} op je computer` : s === 'ios' ? `Zet ${esc(NAAM)} op je beginscherm` : `Zet ${esc(NAAM)} op je tablet of telefoon`;
  const uitleg = {
    knop: 'Dan werkt het ook zonder internet.',
    ios: 'Tik op <b>Deel</b> ⬆️ en kies <b>Zet op beginscherm</b>.',
    dock: 'Kies bovenaan <b>Archief</b> en dan <b>Voeg toe aan Dock</b>.',
    bladwijzer: `Maak een bladwijzer: druk op ${toetsen()}.`
  }[s];
  const ofBladwijzer = computer && s !== 'bladwijzer' ? `<small>Of maak een bladwijzer: ${toetsen()}</small>` : '';
  box.innerHTML = `<div class="card install"><span class="emoji">${computer ? '💻' : '📲'}</span><div><b>${titel}</b><small>${uitleg}</small>${ofBladwijzer}</div>
    ${s === 'knop' ? '<button class="btn primary" id="inst">Installeren</button>' : ''}
    ${computer ? '<button class="weg" id="inst-weg" aria-label="Dit blokje niet meer laten zien">✕</button>' : ''}</div>`;
  $('#inst')?.addEventListener('click', installeer);
  $('#inst-weg')?.addEventListener('click', klikWeg);
}

/* ---------- melding na een tijdje oefenen ----------
   Alleen als de app nog niet geïnstalleerd is, nooit midden in een oefening of spelletje (dat regelt
   app.js), hooguit één keer per bezoek, en na "Later" pas weer na een paar dagen. */
export function misschienInstallMelding() {
  const s = soort(), computer = isComputer(navigator);
  if (meldingGetoond || !s || isGeinstalleerd() || isWeggeklikt()) return;
  if (Date.now() - appGestart < INSTALL_MELDING_NA_MINUTEN * 60e3) return;
  const laatst = apparaatInstelling('installGevraagd');
  if (laatst && Date.now() - laatst < INSTALL_MELDING_OPNIEUW_NA_DAGEN * 864e5) return;
  meldingGetoond = true;
  zetApparaatInstelling('installGevraagd', Date.now());

  const zonderInternet = '<p>Dan staat de app tussen je andere apps en kun je ook rekenen zonder internet.</p>';
  const ofBladwijzer = `<p class="small muted">Of maak een bladwijzer: ${toetsen()}</p>`;
  const later = '<button class="btn" data-doe="later">Later</button>';
  const gelukt = `<div class="knoppen"><button class="btn primary big" data-doe="gelukt">Gelukt!</button>${later}</div>`;
  const inhoud = {
    knop: `${zonderInternet}${computer ? ofBladwijzer : ''}
      <div class="knoppen"><button class="btn primary big" data-doe="installeren">Installeren</button>${later}</div>`,
    ios: `${zonderInternet}
      <ol class="stappen"><li>Tik op <b>Deel</b> <span aria-hidden="true">⬆️</span> (bovenaan of onderaan het scherm).</li><li>Kies <b>Zet op beginscherm</b>.</li><li>Tik op <b>Voeg toe</b>.</li></ol>
      <div class="knoppen"><button class="btn primary big" data-doe="later">Oké</button></div>`,
    dock: `${zonderInternet}
      <ol class="stappen"><li>Klik bovenaan op <b>Archief</b>.</li><li>Kies <b>Voeg toe aan Dock</b>.</li><li>Klik op <b>Voeg toe</b>.</li></ol>${ofBladwijzer}${gelukt}`,
    bladwijzer: `<p>Maak een bladwijzer, dan vind je de app zo weer terug.</p><p>Druk op ${toetsen()}</p>${gelukt}`
  }[s];
  const vorigeFocus = document.activeElement;
  const m = document.createElement('div');
  m.className = 'melding-achter';
  m.innerHTML = `<div class="card melding" role="dialog" aria-modal="true" aria-labelledby="melding-titel">
    <img src="iconen/rekenzombie.svg" alt="" width="72" height="72">
    <h2 id="melding-titel">Zet ${esc(NAAM)} op je ${computer ? 'computer' : 'beginscherm'}</h2>${inhoud}</div>`;
  document.body.appendChild(m);
  const sluit = () => { m.remove(); document.removeEventListener('keydown', toets); vorigeFocus?.focus?.({ preventScroll: true }); };
  const toets = e => { if (e.key === 'Escape') sluit(); };
  document.addEventListener('keydown', toets);
  m.addEventListener('click', e => {
    const doe = e.target.closest('[data-doe]')?.dataset.doe;
    if (e.target !== m && !doe) return;
    sluit();
    if (doe === 'installeren') installeer();
    if (doe === 'gelukt') klikWeg();
  });
  $('.btn', m).focus();
}
