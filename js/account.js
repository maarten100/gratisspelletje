/* De omgeving voor ouders en verzorgers: #/account

   Volgorde van de schermen:
   1. niet ingelogd → ouderpoort (knop 3 seconden ingedrukt houden) → e-mail → code uit de mail
   2. eerste keer   → naam → pincode kiezen
   3. wel ingelogd  → pincode
   4. overzicht     → kinderen, voortgang van dit apparaat bewaren, pincode wijzigen, uitloggen

   Zodra je de omgeving verlaat, gaat hij weer op slot (vergrendel). */
import { NAAM, DONATIE_BEDRAGEN, DONATIE_LINK } from './config.js';
import { $, esc } from './scherm.js';
import { S, save } from './opslag.js';
import { nieuwKind, sterren } from './kind.js';
import { leegProfiel, leesProfiel, profielVelden, VOOR_VOLWASSENE } from './profiel.js';
import * as server from './server.js';

const POORT_MS = 3000;
let open = false;          // pincode of mailcode net ingevuld
let poortOpen = false;     // knop lang genoeg ingedrukt
let nieuwePin = false;     // na "pincode vergeten"
let beurt = 0;             // telt op bij elk nieuw scherm, zodat een laat antwoord geen ander scherm overschrijft

export function vergrendel() { open = poortOpen = nieuwePin = false; beurt++; }

const scherm = html => { beurt++; const app = $('#app'); app.innerHTML = `<div class="card profile account">${html}</div>`; app.querySelector('[autofocus]')?.focus(); return app; };
const bezig = () => scherm('<p class="muted" role="status">Even laden…</p>');
const foutHTML = '<p class="melding-fout" role="alert" hidden></p>';

/* Koppel een formulier: knop uit tijdens het wachten, foutmelding onder het formulier */
function formulier(sel, doe) {
  const f = $(sel);
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const knop = $('[type=submit]', f), fout = $('.melding-fout', f), nu = beurt;
    if (knop.disabled) return;
    knop.disabled = true; fout.hidden = true;
    try { await doe(f); } catch (x) {
      if (nu !== beurt) return;
      fout.textContent = melding(x); fout.hidden = false;
    }
    knop.disabled = false;
  });
}
function melding(x) {
  if (!(x instanceof server.Melding)) console.error(x);
  return x instanceof server.Melding ? x.message : 'Er ging iets mis. Probeer het opnieuw.';
}
/* Laat na het laden een scherm zien, behalve als er intussen een ander scherm is gekozen */
async function laden(haal, toon) {
  bezig();
  const nu = beurt;
  try {
    const uit = await haal();
    if (nu === beurt) toon(uit);
  } catch (x) {
    if (nu !== beurt) return;
    scherm(`<h1>Dat lukt nu niet</h1><p>${esc(melding(x))}</p><button class="btn primary" id="opnieuw">Opnieuw proberen</button>`);
    $('#opnieuw').addEventListener('click', () => laden(haal, toon));
  }
}

/* ---------- startpunt ---------- */
export function viewAccount([deel, id]) {
  laden(async () => { const wie = await server.ingelogd(); return { wie, pin: !!wie && !open && await server.heeftPin() }; }, ({ wie, pin }) => {
    if (!wie) { open = false; return poortOpen ? toonEmail() : toonPoort(); }
    if (pin) return toonPin();
    if (!open && !poortOpen) return toonPoort();   // ingelogd, maar het kiezen van een pincode is ooit afgebroken
    open = true;
    naInloggen(wie, deel, id);
  });
}
/* Ingelogd en van het slot: is het account al helemaal ingericht? */
function naInloggen(wie, deel, id) {
  laden(async () => {
    const [account, pin] = await Promise.all([server.leesAccount(wie.id), server.heeftPin()]);
    return { account, pin, kinderen: account ? await server.leesKinderen() : [] };
  }, ({ account, pin, kinderen }) => {
    if (!account) return toonNaam(wie);
    if (!pin || nieuwePin) return toonNieuwePin(wie);
    if (deel === 'nieuw') return toonKind(account, null);
    if (deel === 'kind') { const k = kinderen.find(x => x.id === id); if (k) return toonKind(account, k); }
    if (deel === 'pincode') return toonWijzigPin();
    toonOverzicht(wie, account, kinderen);
  });
}
const naarOverzicht = () => { if (location.hash === '#/account') viewAccount([]); else location.hash = '#/account'; };

/* ---------- 1. ouderpoort ---------- */
function toonPoort() {
  scherm(`<div class="emoji huge">🔒</div><h1>Voor ouders en verzorgers</h1>
    <p>Ben je een kind? Vraag dan je ouder of verzorger om te helpen.</p>
    <p>Ben je een ouder of verzorger? Houd de knop <b>3 seconden</b> ingedrukt.</p>
    <button class="btn big primary poort" id="poort"><span>Ingedrukt houden</span></button>`);
  const knop = $('#poort'), nu = beurt;
  let klok = null;
  const los = () => { clearTimeout(klok); klok = null; knop.classList.remove('vol'); };
  const druk = () => {
    if (klok) return;
    knop.classList.add('vol');
    klok = setTimeout(() => { if (nu !== beurt) return; poortOpen = true; viewAccount([]); }, POORT_MS);
  };
  knop.style.setProperty('--duur', POORT_MS + 'ms');
  knop.addEventListener('pointerdown', e => { if (e.button === 0) druk(); });
  for (const t of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) knop.addEventListener(t, los);
  /* lang drukken op een telefoon of tablet mag geen menu openen */
  knop.addEventListener('contextmenu', e => e.preventDefault());
  knop.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); druk(); } });
  knop.addEventListener('keyup', los);
}

/* ---------- inloggen met een code ---------- */
function toonEmail(email = '') {
  scherm(`<h1>${nieuwePin ? 'Nieuwe pincode' : 'Inloggen of account maken'}</h1>
    <p>${nieuwePin ? 'Log opnieuw in met je e-mailadres. Daarna kies je een nieuwe pincode.' : 'Vul je e-mailadres in. Je krijgt een mail met een code. Een wachtwoord is niet nodig.'}</p>
    <form id="f"><label>Je e-mailadres<input type="email" name="email" required autocomplete="email" value="${esc(email)}" autofocus></label>
    ${foutHTML}<button class="btn big primary" type="submit">Stuur mij een code</button></form>
    ${nieuwePin ? '' : '<p class="small muted">Met een account bewaar je de voortgang van je kind. We gebruiken je e-mailadres alleen om je te laten inloggen.</p>'}`);
  formulier('#f', async f => {
    const adres = f.email.value.trim(), nu = beurt;
    await server.stuurCode(adres);
    if (nu === beurt) toonCode(adres);
  });
}
function toonCode(email) {
  scherm(`<h1>Vul de code in</h1><p>We hebben een code van 6 cijfers gestuurd naar <b>${esc(email)}</b>. Niets gekregen? Kijk ook bij de ongewenste mail.</p>
    <form id="f"><label>Code uit de mail<input class="cijfers" name="code" required inputmode="numeric" autocomplete="one-time-code" maxlength="10" autofocus></label>
    ${foutHTML}<button class="btn big primary" type="submit">Inloggen</button></form>
    <button class="linkknop" id="anders">Nieuwe code of ander e-mailadres</button>`);
  $('#anders').addEventListener('click', () => toonEmail(email));
  formulier('#f', async f => {
    const code = f.code.value.replace(/\D/g, ''), nu = beurt;
    if (code.length !== 6) throw new server.Melding('De code heeft 6 cijfers.');
    await server.controleerCode(email, code);
    if (nu !== beurt) return;
    open = true; naarOverzicht();
  });
}

/* ---------- 2. eerste keer: naam en pincode ---------- */
function toonNaam(wie) {
  scherm(`<h1>Welkom!</h1><p>Hoe noemt je kind jou? Die naam ziet je kind straks in de app.</p>
    <form id="f"><label>Je naam<input name="naam" maxlength="40" required autocomplete="off" placeholder="Bijvoorbeeld: mama, opa of Sanne" autofocus></label>
    ${foutHTML}<button class="btn big primary" type="submit">Verder</button></form>`);
  formulier('#f', async f => {
    const naam = f.naam.value.trim(), nu = beurt;
    if (!naam) throw new server.Melding('Vul een naam in.');
    await server.maakAccount(wie.id, naam);
    if (nu === beurt) naarOverzicht();
  });
}
const PINVELD = 'inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required autocomplete="off" title="4 cijfers"';
const pinInvoer = (naam, label, extra = '') => `<label>${label}<input class="cijfers geheim" name="${naam}" ${PINVELD} ${extra}></label>`;
function pinAntwoord(uitslag) {
  if (uitslag === 'goed') return;
  throw new server.Melding({
    fout: 'Deze pincode klopt niet.',
    geblokkeerd: 'Te vaak een foute pincode. Wacht 15 minuten, of kies "Pincode vergeten".',
    ongeldig: 'Een pincode bestaat uit 4 cijfers.'
  }[uitslag] || 'Er is geen pincode gevonden. Log uit en log opnieuw in.');
}
const zelfdePin = f => { if (f.nieuw.value !== f.nogeens.value) throw new server.Melding('De twee pincodes zijn niet hetzelfde.'); };
function toonNieuwePin() {
  scherm(`<h1>Kies een pincode</h1><p>Met deze pincode blijven kinderen uit dit deel van de app.</p>
    <form id="f">${pinInvoer('nieuw', 'Pincode van 4 cijfers', 'autofocus')}${pinInvoer('nogeens', 'Nog een keer')}
    ${foutHTML}<button class="btn big primary" type="submit">Opslaan</button></form>`);
  formulier('#f', async f => {
    zelfdePin(f);
    const nu = beurt, uitslag = await server.zetPin(f.nieuw.value);
    /* De database accepteert een nieuwe pincode alleen vlak na het inloggen met een mailcode */
    if (uitslag === 'fout' || uitslag === 'geblokkeerd') throw new server.Melding('Dit duurde te lang. Log uit en log opnieuw in met een nieuwe code.');
    pinAntwoord(uitslag);
    if (nu !== beurt) return;
    nieuwePin = false; naarOverzicht();
  });
}

/* ---------- 3. pincode invullen ---------- */
function toonPin() {
  scherm(`<div class="emoji huge">🔒</div><h1>Voor ouders en verzorgers</h1>
    <form id="f">${pinInvoer('pin', 'Je pincode', 'autofocus')}
    ${foutHTML}<button class="btn big primary" type="submit">Openen</button></form>
    <button class="linkknop" id="vergeten">Pincode vergeten?</button>`);
  $('#vergeten').addEventListener('click', () => laden(server.logUit, () => { nieuwePin = poortOpen = true; toonEmail(); }));
  formulier('#f', async f => {
    const nu = beurt;
    f.pin.select();
    const uitslag = await server.controleerPin(f.pin.value);
    if (nu !== beurt) return;
    pinAntwoord(uitslag);
    open = true; viewAccount(location.hash.slice(1).split('/').filter(Boolean).slice(1));
  });
}
function toonWijzigPin() {
  scherm(`<h1>Pincode wijzigen</h1>
    <form id="f">${pinInvoer('oud', 'Huidige pincode', 'autofocus')}${pinInvoer('nieuw', 'Nieuwe pincode')}${pinInvoer('nogeens', 'Nieuwe pincode nog een keer')}
    ${foutHTML}<button class="btn big primary" type="submit">Opslaan</button></form>
    <a href="#/account">Terug</a>`);
  formulier('#f', async f => {
    zelfdePin(f);
    const nu = beurt;
    pinAntwoord(await server.controleerPin(f.oud.value));
    pinAntwoord(await server.wijzigPin(f.oud.value, f.nieuw.value));
    if (nu === beurt) naarOverzicht();
  });
}

/* ---------- donatie ---------- */
/* Gewone links: er gaat pas iets naar bunq als iemand klikt. De knop van bunq zelf bevat een trackingcode, dus die gebruiken we niet. */
function donatieHTML() {
  const link = (pad, tekst) => `<a class="btn" href="${DONATIE_LINK}${pad}" target="_blank" rel="noopener noreferrer">${tekst}</a>`;
  return `<section class="doneren"><h2>${esc(NAAM)} steunen</h2>
    <p>${esc(NAAM)} is gratis te gebruiken. Maar mocht je het waarderen, dan wordt een eenmalige donatie erg op prijs gesteld.</p>
    <img src="iconen/bunq.png" alt="bunq" width="84" height="84">
    <div class="bedragen">${DONATIE_BEDRAGEN.map(b => link('/' + b, '€ ' + b)).join('')}${link('', 'Ander bedrag')}</div>
    <small>Je betaalt op de beveiligde pagina van bunq: <b>${DONATIE_LINK.replace('https://', '')}</b>. Bijvoorbeeld met iDEAL | Wero.</small></section>`;
}

/* ---------- 4. overzicht ---------- */
function toonOverzicht(wie, account, kinderen) {
  const hier = S.profile && !kinderen.some(k => k.id === S.id);
  const n = sterren(S);
  scherm(`<h1>Hallo ${esc(account.naam)}</h1>
    ${hier ? `<section class="overzetten"><span class="emoji">${esc(S.profile.avatar)}</span><div><b>Voortgang van ${esc(S.profile.name)} bewaren?</b>
      <small>Op dit apparaat staan ${n === 1 ? '1 ster' : n + ' sterren'} van ${esc(S.profile.name)}, groep ${S.profile.groep}. Bewaar ze in je account als kindprofiel. Op dit apparaat verandert er niets.</small></div>
      <form id="over">${foutHTML}<button class="btn primary" type="submit">Bewaren in mijn account</button></form></section>` : ''}
    <h2>Kinderen</h2>
    ${kinderen.length ? `<ul class="kinderen">${kinderen.map(k => `<li><a href="#/account/kind/${k.id}"><span class="emoji">${esc(k.avatar)}</span><span><b>${esc(k.naam)}</b><small>Groep ${k.groep}${k.id === S.id ? ' · oefent op dit apparaat' : ''}</small></span><span class="wijzig">Wijzigen</span></a></li>`).join('')}</ul>`
      : '<p class="muted">Er staan nog geen kinderen in je account.</p>'}
    ${kinderen.length < 10 ? '<a class="btn" href="#/account/nieuw">+ Kind toevoegen</a>' : ''}
    ${donatieHTML()}
    <hr><p class="small muted">Ingelogd als ${esc(wie.email)}</p>
    <div class="row"><a class="btn" href="#/account/pincode">Pincode wijzigen</a><button class="btn" id="uit">Uitloggen</button></div>`);
  if (hier) formulier('#over', async () => {
    const nu = beurt;
    await server.bewaarKind(S, account.id);
    if (nu === beurt) naarOverzicht();
  });
  $('#uit').addEventListener('click', () => laden(server.logUit, () => { vergrendel(); location.hash = '#/'; }));
}

/* ---------- kind toevoegen of wijzigen ---------- */
function toonKind(account, rij) {
  const p = rij ? { name: rij.naam, groep: rij.groep, avatar: rij.avatar, methode: rij.methode } : leegProfiel();
  scherm(`<h1>${rij ? esc(rij.naam) + ' wijzigen' : 'Kind toevoegen'}</h1>
    <form id="f">${profielVelden(p, VOOR_VOLWASSENE)}${foutHTML}<button class="btn big primary" type="submit">Opslaan</button></form>
    <a href="#/account">Terug</a>`);
  formulier('#f', async f => {
    const nieuw = leesProfiel(f), tijd = Date.now(), nu = beurt;
    if (rij) {
      await server.wijzigKind(rij.id, nieuw, tijd);
      if (rij.id === S.id) { if (S.profile?.groep !== nieuw.groep) S.filter = nieuw.groep; S.profile = nieuw; S.profielTijd = tijd; save(); }
    } else await server.bewaarKind({ ...nieuwKind(), profile: nieuw, profielTijd: tijd }, account.id);
    if (nu === beurt) naarOverzicht();
  });
}
