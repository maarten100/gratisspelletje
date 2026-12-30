/* Synchroniseren: de voortgang van de kinderen gelijk houden tussen dit apparaat en het account.

   - Het apparaat blijft de basis. Zonder internet of account werkt alles gewoon; dan gebeurt hier niets.
   - Elk kind dat in het account staat, heeft lokaal een veld  sync: { versie, vuil }
       versie  het versienummer van de server dat we het laatst gezien hebben
       vuil    true als er op dit apparaat iets veranderd is dat nog niet op de server staat
   - Is de server nieuwer dan wat we kennen, dan halen we die versie op en voegen we samen (regels: kind.js).
   - Versturen lukt alleen als de server nog op de versie staat die wij kennen. Was een ander
     apparaat ons net voor, dan halen we eerst zijn versie op. Zo overschrijft niemand iets.
   - Wanneer? Bij het openen, een minuut na een wijziging, als de app naar de achtergrond gaat, als
     hij weer in beeld komt en als er weer internet is. */
import { naarRij, vanRij, voegSamen, zelfdeInhoud } from './kind.js';
import * as opslag from './opslag.js';

/* ---------- de kern (zonder browser te testen: tests/sync.test.mjs) ----------
   server: { leesVersies(), leesVerwijderd(), leesKind(id), werkBij(kind, versie) → nieuwe versie, of null als een ander ons voor was }
   winkel: { alle(), geef(id), zet(kind), haalWeg(id), bewaar() }
   Geeft true als er op dit apparaat iets zichtbaars veranderd is. */
export async function syncKinderen(server, winkel) {
  let veranderd = false;
  const rijen = await server.leesVersies();
  /* verwijderd door de ouder of verzorger: ook van dit apparaat */
  for (const id of await server.leesVerwijderd()) if (winkel.geef(id)?.sync && winkel.haalWeg(id)) veranderd = true;
  for (const { id, versie } of rijen) {
    let opServer = versie;
    for (let poging = 0; poging < 5; poging++) {
      if (winkel.geef(id)?.sync?.versie !== opServer) {
        const rij = await server.leesKind(id);
        if (!rij) break;                               // net verwijderd
        opServer = rij.versie;
        const daar = vanRij(rij), hier = winkel.geef(id);   // pas nu lezen: het kind kan intussen doorgeoefend hebben
        const samen = hier ? voegSamen(hier, daar) : daar;
        samen.sync = { versie: opServer, vuil: !zelfdeInhoud(samen, daar) };
        if (!hier || !zelfdeInhoud(samen, hier)) veranderd = true;
        if (hier && hier.profile?.groep !== samen.profile.groep) samen.filter = null;
        winkel.zet(samen);
      }
      const kind = winkel.geef(id);
      if (!kind.sync.vuil) break;
      kind.sync.vuil = false;                          // oefent het kind nu door, dan wordt dit vanzelf weer true
      let nieuw;
      try { nieuw = await server.werkBij(kind, opServer); } catch (fout) {
        winkel.geef(id).sync.vuil = true; winkel.bewaar();
        throw fout;
      }
      const na = winkel.geef(id);
      if (nieuw != null) { na.sync.versie = nieuw; winkel.bewaar(); break; }
      na.sync = { versie: null, vuil: true };          // een ander apparaat was ons voor: opnieuw ophalen
    }
  }
  /* staat een kind om een andere reden niet in het account, dan blijft het hier veilig staan, zonder synchroniseren */
  const ids = new Set(rijen.map(r => r.id));
  for (const k of winkel.alle()) if (k.sync && !ids.has(k.id) && !k.sync.weg) { delete k.sync; veranderd = true; }
  winkel.bewaar();
  return veranderd;
}

/* ---------- in de app ---------- */
const WACHT_MS = 60e3;
/* Niet midden in een oefening of spelletje: dan proberen we het de volgende keer */
function haalWeg(id) {
  if (opslag.S.id === id && ['sessie', 'spel'].includes(document.body.dataset.view)) { opslag.geefKind(id).sync.weg = true; return false; }
  opslag.haalKindWeg(id); return true;
}
const winkel = { alle: opslag.kinderenHier, geef: opslag.geefKind, zet: opslag.zetKind, haalWeg, bewaar: opslag.bewaar };
let bezig = null, klok = null, laatst = 0, naWijziging = () => {};

/* Nu synchroniseren. Gooit een Melding als het niet lukt. Loopt er al een ronde, dan wachten we die af en doen er nog één. */
export async function syncNu() {
  while (bezig) await bezig.catch(() => {});
  bezig = ronde();
  try { return await bezig; } finally { bezig = null; }
}
async function ronde() {
  clearTimeout(klok); klok = null;
  if (!opslag.apparaatInstelling('account')) return false;
  laatst = Date.now();
  const server = await import('./server.js');          // pas laden als er een account is
  if (!await server.magSynchroniseren()) {             // uitgelogd of ontkoppeld: alles blijft hier staan
    opslag.zetApparaatInstelling('account', null); opslag.vergeetSync();
    naWijziging(); return true;
  }
  const veranderd = await syncKinderen(server, winkel);
  opslag.ruimLeegKindOp();
  opslag.zetApparaatInstelling('laatstBijgewerkt', Date.now());
  if (veranderd) naWijziging();
  return veranderd;
}
/* Op de achtergrond: lukt het niet, dan proberen we het later opnieuw. Het kind merkt er niets van. */
const stil = () => { if (navigator.onLine !== false && opslag.apparaatInstelling('account')) syncNu().catch(() => {}); };
const isVuil = () => opslag.kinderenHier().some(k => k.sync?.vuil);

export function startSync(bijWijziging) {
  naWijziging = bijWijziging;
  if (!opslag.apparaatInstelling('account')) opslag.vergeetSync();   // bv. het opnieuw inloggen is ooit afgebroken
  opslag.bijBewaren(() => { if (!klok && opslag.geefKind(opslag.S.id)?.sync) klok = setTimeout(() => { klok = null; stil(); }, WACHT_MS); });
  window.addEventListener('online', stil);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' ? isVuil() : Date.now() - laatst > WACHT_MS) stil();
  });
  stil();
}
