/* De omgeving voor ouders en verzorgers: #/account

   Volgorde van de schermen:
   1. niet ingelogd → ouderpoort (knop 3 seconden ingedrukt houden) → e-mail → code uit de mail
   2. eerste keer   → naam → pincode kiezen
   3. wel ingelogd  → pincode
   4. overzicht     → kinderen, voortgang van dit apparaat bewaren, apparaat koppelen, pincode wijzigen, uitloggen

   Een ander apparaat koppelen kan zonder e-mail, met een koppelcode: #/koppelen (viewKoppelen).

   Zodra je de omgeving verlaat, gaat hij weer op slot (vergrendel). */
import { NAAM, DONATIE_BEDRAGEN, DONATIE_LINK } from './config.js';
import { $, esc } from './scherm.js';
import { S, apparaatInstelling, geefKind, haalKindWeg, kinderenHier, maakReservekopie, vergeetSync, wisReservekopie, zetApparaatInstelling, zetKind } from './opslag.js';
import { nieuwKind, sterren, voegLosKindToe } from './kind.js';
import { opnieuwKiezen } from './kiezen.js';
import { syncNu } from './sync.js';
import { deelHTML, startDelen } from './delen.js';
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
    const [account, pin] = await Promise.all([server.leesAccount(), server.heeftPin()]);
    if (!account) return { account, pin, kinderen: [] };
    await syncNu();   // dan staan alle kinderen ook op dit apparaat
    return { account, pin, kinderen: await server.leesKinderen(), apparaten: deel === 'koppelen' ? await server.leesApparaten() : [] };
  }, ({ account, pin, kinderen, apparaten }) => {
    if (!account) return toonNaam(wie);
    if (!pin || nieuwePin) return toonNieuwePin(wie);
    if (deel === 'nieuw') return toonKind(account, null);
    if (deel === 'kind') { const k = kinderen.find(x => x.id === id); if (k) return toonKind(account, k); }
    if (deel === 'pincode') return toonWijzigPin();
    if (deel === 'koppelen') return toonKoppelen(apparaten);
    if (deel === 'verwijderen') return toonVerwijderAccount(wie, kinderen);
    toonOverzicht(wie, account, kinderen);
  });
}
const naarOverzicht = () => { if (location.hash === '#/account') viewAccount([]); else location.hash = '#/account'; };

/* ---------- 1. ouderpoort ---------- */
function toonPoort() {
  scherm(`<div class="emoji huge">🔒</div><h1>Voor ouders en verzorgers</h1>
    <p>Ben je een kind? Vraag dan je ouder of verzorger om te helpen.</p>
    <p>Ben je een ouder of verzorger? Houd de knop <b>3 seconden</b> ingedrukt.</p>
    <button class="btn big primary poort" id="poort"><span>Ingedrukt houden</span></button>
    ${apparaatInstelling('account') ? '' : '<p><a href="#/koppelen">Ik heb een koppelcode</a></p>'}`);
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
  const account = apparaatInstelling('account'), gekoppeld = account?.soort === 'apparaat';
  scherm(`${gekoppeld ? `<section class="overzetten"><span class="emoji">🔗</span><div><b>Gekoppeld met het account van ${esc(account.naam)}</b><small>De voortgang op dit apparaat wordt vanzelf bijgewerkt. Je hoeft hier niet in te loggen.</small></div>
      <form id="uit">${foutHTML}<button class="btn" type="submit">Ontkoppelen</button><p class="small muted">${UIT_UITLEG}</p></form></section>` : ''}<h1>${nieuwePin ? 'Nieuwe pincode' : 'Inloggen of account maken'}</h1>
    <p>${nieuwePin ? 'Log opnieuw in met je e-mailadres. Daarna kies je een nieuwe pincode.' : 'Vul je e-mailadres in. Je krijgt een mail met een code. Een wachtwoord is niet nodig.'}</p>
    <form id="f"><label>Je e-mailadres<input type="email" name="email" required autocomplete="email" value="${esc(email)}" autofocus></label>
    ${foutHTML}<button class="btn big primary" type="submit">Stuur mij een code</button></form>
    ${nieuwePin ? '' : '<p class="small muted">Met een account bewaar je de voortgang van je kind. We gebruiken je e-mailadres alleen om je te laten inloggen. Lees onze <a href="#/privacy">privacyverklaring</a>.</p>'}`);
  if (gekoppeld) formulier('#uit', uitloggen);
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
  scherm(`<h1>Welkom!</h1><p>Hoe mogen we je noemen? Deze naam staat bij je account en op apparaten die je koppelt.</p>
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
  $('#vergeten').addEventListener('click', () => laden(async () => { await syncNu(); await server.logUit(); }, () => { nieuwePin = poortOpen = true; toonEmail(); }));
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
  const los = kinderenHier().filter(k => k.profile && !kinderen.some(x => x.id === k.id));
  scherm(`<h1>Hallo ${esc(account.naam)}</h1>
    ${los.map((k, i) => losHTML(k, i, kinderen)).join('')}
    <h2>Kinderen</h2>
    ${kinderen.length ? `<ul class="kinderen">${kinderen.map(k => `<li><a href="#/account/kind/${k.id}"><span class="emoji">${esc(k.avatar)}</span><span><b>${esc(k.naam)}</b><small>Groep ${k.groep} · ⭐ ${geefKind(k.id) ? sterren(geefKind(k.id)) : 0}</small></span><span class="wijzig">Wijzigen</span></a></li>`).join('')}</ul>`
      : '<p class="muted">Er staan nog geen kinderen in je account.</p>'}
    ${kinderen.length < 10 ? '<a class="btn" href="#/account/nieuw">+ Kind toevoegen</a>' : ''}
    ${kinderen.length ? `<section class="overzetten"><span class="emoji">📱</span><div><b>Ook op een ander apparaat oefenen?</b><small>Koppel een tablet, telefoon of computer met een code. De voortgang blijft op alle apparaten gelijk.</small></div><a class="btn primary" href="#/account/koppelen">Apparaat koppelen</a></section>` : ''}
    ${donatieHTML()}
    ${deelHTML()}
    <hr><p class="small muted">Ingelogd als ${esc(wie.email)} · <a href="#/privacy">Privacyverklaring</a></p>
    <div class="row"><a class="btn" href="#/account/pincode">Pincode wijzigen</a></div>
    <form id="uit">${foutHTML}<button class="btn" type="submit">Uitloggen</button></form><p class="small muted">${UIT_UITLEG}</p>
    <p class="small"><a href="#/account/verwijderen">Account verwijderen</a></p>`);
  formulier('#uit', uitloggen);
  startDelen();
  los.forEach((k, i) => formulier('#over' + i, async f => {
    const nu = beurt;
    await bewaarLosKind(k.id, f.doel.value, account.id);
    if (nu === beurt) naarOverzicht();
  }));
}
/* Een kind dat wel op dit apparaat staat, maar niet in het account */
function losHTML(k, i, kinderen) {
  const n = sterren(k), naam = esc(k.profile.name);
  const zelfde = kinderen.find(x => x.naam.toLowerCase() === k.profile.name.toLowerCase());
  return `<section class="overzetten"><span class="emoji">${esc(k.profile.avatar)}</span><div><b>Voortgang van ${naam} bewaren?</b>
      <small>Op dit apparaat staan ${n === 1 ? '1 ster' : n + ' sterren'} van ${naam}, groep ${k.profile.groep}. Dit kind staat nog niet in je account.</small></div>
    <form id="over${i}">${kinderen.length ? `<label>Wie is dit?<select name="doel"><option value="">Een nieuw kind</option>${kinderen.map(x => `<option value="${x.id}" ${x === zelfde ? 'selected' : ''}>Dit is ${esc(x.naam)} (voeg de voortgang samen)</option>`).join('')}</select></label>` : '<input type="hidden" name="doel" value="">'}
    ${foutHTML}<button class="btn primary" type="submit">Bewaren in mijn account</button></form></section>`;
}
async function bewaarLosKind(id, doel, ouderId) {
  if (!doel) {
    await server.bewaarKind(geefKind(id), ouderId);
    await syncNu(); return;
  }
  await syncNu();                                   // eerst de nieuwste versie van het kind uit het account
  const kind = geefKind(doel);
  if (!kind?.sync) throw new server.Melding('Dit kind staat niet meer in je account.');
  maakReservekopie();
  const samen = voegLosKindToe(kind, geefKind(id));
  samen.sync = { ...kind.sync, vuil: true };
  const oefendeNu = S.id === id;
  zetKind(samen); haalKindWeg(id);
  if (oefendeNu) opnieuwKiezen();
  await syncNu();
}

/* ---------- uitloggen of ontkoppelen ---------- */
/* De kinderen uit het account gaan van dit apparaat; na opnieuw inloggen staan ze er weer.
   Eerst gaat alles naar het account. Lukt dat niet, dan loggen we niet uit, zodat er niets kwijtraakt.
   Kinderen die niet in het account staan, blijven op het apparaat. */
const UIT_UITLEG = 'De kinderen staan dan niet meer op dit apparaat. In het account blijft alles bewaard.';
async function uitloggen() {
  const gekoppeld = apparaatInstelling('account')?.soort === 'apparaat';
  await syncNu();
  const uitAccount = kinderenHier().filter(k => k.sync);
  if (uitAccount.some(k => k.sync.vuil)) throw new server.Melding('Nog niet alles staat in het account. Probeer het zo nog een keer.');
  if (gekoppeld) await server.ontkoppelDit(); else await server.logUit();
  for (const k of uitAccount) haalKindWeg(k.id);
  wisReservekopie(); vergeetSync(); opnieuwKiezen(); vergrendel();
  location.hash = '#/';
}

/* ---------- account verwijderen ---------- */
function toonVerwijderAccount(wie, kinderen) {
  scherm(`<h1>Account verwijderen</h1>
    <p>Dit verwijdert het account van <b>${esc(wie.email)}</b>${kinderen.length ? `, met de voortgang van <b>${kinderen.map(k => esc(k.naam)).join(', ')}</b>` : ''}. Ook van dit apparaat.</p>
    <p><b>Dit kun je niet terugdraaien.</b></p>
    <form id="f">${pinInvoer('pin', 'Vul je pincode in om te bevestigen')}
    ${foutHTML}<button class="btn danger big" type="submit">Account voorgoed verwijderen</button></form>
    <p class="small muted">Op andere apparaten kunnen de kinderen nog wel staan. Log daar eerst uit als je ze ook daar weg wilt hebben.</p>
    <a href="#/account">Terug</a>`);
  formulier('#f', async f => {
    pinAntwoord(await server.verwijderAccount(f.pin.value));
    for (const k of kinderenHier().filter(x => x.sync)) haalKindWeg(k.id);
    wisReservekopie(); vergeetSync(); opnieuwKiezen();
    await server.logUit().catch(() => {});          // de inlog bestaat al niet meer
    zetApparaatInstelling('account', null);
    scherm('<h1>Je account is verwijderd</h1><p>Je kunt de app gewoon zonder account blijven gebruiken.</p><a class="btn primary" href="#/">Naar het begin</a>');
  });
}

/* ---------- apparaat koppelen ---------- */
function toonKoppelen(apparaten) {
  scherm(`<h1>Apparaat koppelen</h1>
    <ol class="stappen"><li>Open <b>${esc(location.host)}</b> op het andere apparaat.</li><li>Tik onderaan op <b>Ik heb een koppelcode</b>.</li><li>Vul daar deze code in:</li></ol>
    <p class="koppelcode" id="code" aria-live="polite">····-····</p><p class="small muted">10 minuten geldig, voor één apparaat.</p>
    <form id="f">${foutHTML}<button class="btn primary" type="submit">Maak een code</button></form>
    ${apparaten.length ? `<h2>Gekoppelde apparaten</h2><ul class="kinderen">${apparaten.map(a => `<li class="apparaat"><span class="emoji">📱</span><span><b>Gekoppeld op ${new Date(a.gekoppeld_op).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' })}</b><small>${new Date(a.gekoppeld_op).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })} uur</small></span><button class="btn" data-los="${esc(a.user_id)}">Ontkoppelen</button></li>`).join('')}</ul>
      <p class="small muted">Na het ontkoppelen blijven de kinderen op dat apparaat staan, maar de voortgang wordt er niet meer bijgewerkt.</p>` : ''}
    <a href="#/account">Terug</a>`);
  formulier('#f', async f => {
    const nu = beurt, code = await server.maakKoppelcode();
    if (nu !== beurt) return;
    $('#code').textContent = code; $('[type=submit]', f).textContent = 'Maak een nieuwe code';
  });
  $('.kinderen')?.addEventListener('click', e => {
    const id = e.target.closest('[data-los]')?.dataset.los;
    if (id) laden(async () => { await server.ontkoppel(id); return server.leesApparaten(); }, toonKoppelen);
  });
}
/* Op het andere apparaat: #/koppelen */
export function viewKoppelen() {
  scherm(`<div class="emoji huge">🔗</div><h1>Dit apparaat koppelen</h1>
    <p>Je ouder of verzorger maakt een koppelcode in het account, bij <b>Apparaat koppelen</b>.</p>
    <form id="f"><label>Koppelcode<input class="cijfers" name="code" required autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12" placeholder="ABCD-2345" autofocus></label>
    ${foutHTML}<button class="btn big primary" type="submit">Koppelen</button></form>`);
  formulier('#f', async f => {
    const nu = beurt;
    if (f.code.value.replace(/[^a-z0-9]/gi, '').length !== 8) throw new server.Melding('Een koppelcode heeft 8 letters en cijfers.');
    const account = await server.koppelMetCode(f.code.value);
    await syncNu();
    opnieuwKiezen();
    if (nu !== beurt) return;
    const los = kinderenHier().filter(k => k.profile && !k.sync);
    scherm(`<div class="emoji huge">🎉</div><h1>Gekoppeld!</h1><p>Dit apparaat hoort nu bij het account van <b>${esc(account.naam)}</b>. De voortgang wordt vanzelf bijgewerkt.</p>
      ${los.length ? `<p class="small muted">${los.map(k => esc(k.profile.name)).join(' en ')} stond al op dit apparaat en hoort nog niet bij het account. Wil je die voortgang ook bewaren, log dan op dit apparaat in met het e-mailadres van het account.</p>` : ''}
      <a class="btn big primary" href="#/">Beginnen! 🚀</a>`);
  });
}

/* ---------- kind toevoegen of wijzigen ---------- */
function toonKind(account, rij) {
  const p = rij ? { name: rij.naam, groep: rij.groep, avatar: rij.avatar, methode: rij.methode } : leegProfiel();
  scherm(`<h1>${rij ? esc(rij.naam) + ' wijzigen' : 'Kind toevoegen'}</h1>
    <form id="f">${profielVelden(p, VOOR_VOLWASSENE)}${foutHTML}<button class="btn big primary" type="submit">Opslaan</button></form>
    <a href="#/account">Terug</a>
    ${rij ? `<hr><button class="btn danger" id="weg">${esc(rij.naam)} verwijderen</button>
      <form id="wegja" hidden><p><b>Weet je het zeker?</b> ${esc(rij.naam)} en alle voortgang verdwijnen uit je account en van alle gekoppelde apparaten. Dit kun je niet terugdraaien.</p>
      ${foutHTML}<button class="btn danger" type="submit">Ja, voorgoed verwijderen</button><button class="btn" type="button" id="wegnee">Nee, bewaren</button></form>` : ''}`);
  if (rij) {
    const vraag = aan => { $('#weg').hidden = aan; $('#wegja').hidden = !aan; };
    $('#weg').addEventListener('click', () => { vraag(true); $('#wegnee').focus(); });
    $('#wegnee').addEventListener('click', () => vraag(false));
    formulier('#wegja', async () => {
      const nu = beurt, oefendeNu = S.id === rij.id;
      await server.verwijderKind(rij.id);
      if (geefKind(rij.id)) haalKindWeg(rij.id);
      wisReservekopie();
      if (oefendeNu) opnieuwKiezen();
      if (nu === beurt) naarOverzicht();
    });
  }
  formulier('#f', async f => {
    const nieuw = leesProfiel(f), tijd = Date.now(), nu = beurt;
    if (rij) {
      await server.wijzigKind(rij.id, nieuw, tijd);   // komt via het synchroniseren op alle apparaten
    } else await server.bewaarKind({ ...nieuwKind(), profile: nieuw, profielTijd: tijd }, account.id);
    if (nu === beurt) naarOverzicht();
  });
}
