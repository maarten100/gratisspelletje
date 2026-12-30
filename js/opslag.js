/* Opslaglaag: hier — en alleen hier — wordt de voortgang gelezen en bewaard.

   De rest van de app werkt met het object S (het kind dat nu oefent) en roept save() aan na
   een wijziging. Waar het echt bewaard wordt, bepaalt de "bewaarplek". Nu is dat de browser van
   dit apparaat (localStorage). Straks komt daar het synchroniseren met de server bij.

   Wat staat er onder SLEUTEL ('rekenjerot-v4')?
   {
     versie: 4,
     apparaat: vaste code van dit apparaat (voor de sterren-tellers, zie kind.js),
     actief: id van het kind dat nu oefent,
     kinderen: { id: kind }      één of meer kinderen (het formaat staat in kind.js),
     account: { id, naam, soort } of null. soort 'ouder' = ingelogd met e-mail, 'apparaat' = gekoppeld met een koppelcode,
     laatstBijgewerkt: tijdstip van de laatste keer synchroniseren,
     bewaarGevraagd: tijdstip waarop het kind de melding "sterren bewaren" wegklikte,
     installGevraagd: tijdstip waarop de melding "zet op je beginscherm" voor het laatst kwam
   }

   Overzetten van oude gegevens (migratie):
   - Versie 2 stond onder 'rekenraket-v2', versie 3 onder 'rekenjerot-v3'.
   - Is er nog geen nieuwe sleutel maar wel een oude? Dan zetten we de nieuwste oude om.
   - Oude sleutels blijven ALTIJD staan als reservekopie. We wissen ze nooit.
   - Kapotte gegevens worden apart bewaard onder SLEUTEL-kapot-<tijd>. */

import { aanvullenKind, nieuwId, nieuwKind, uitOudFormaat } from './kind.js';

export const SLEUTEL = 'rekenjerot-v4';
export const OUDE_SLEUTELS = ['rekenjerot-v3', 'rekenraket-v2'];     // nieuwste eerst
export const VERSIE = 4;

/* Bewaarplek: de browser van dit apparaat. Kan mislukken (bv. privé-venster); dan gaat de app gewoon door. */
export const lokaleOpslag = {
  lees(sleutel) { try { return localStorage.getItem(sleutel); } catch (e) { return null; } },
  schrijf(sleutel, tekst) { try { localStorage.setItem(sleutel, tekst); return true; } catch (e) { return false; } }
};

/* Bewaarplek voor het inloggen (server.js). Dit staat los van de voortgang, onder een eigen sleutel. */
export const inlogOpslag = {
  getItem: sleutel => lokaleOpslag.lees(sleutel),
  setItem: (sleutel, tekst) => { lokaleOpslag.schrijf(sleutel, tekst); },
  removeItem: sleutel => { try { localStorage.removeItem(sleutel); } catch (e) { /* dan stond er ook niets */ } }
};

/* Een leeg apparaat met één (nog naamloos) kind */
export function nieuwApparaat() {
  const k = nieuwKind();
  return { versie: VERSIE, apparaat: nieuwId(), actief: k.id, kinderen: { [k.id]: k }, installGevraagd: null };
}

/* Vul ontbrekende velden aan en controleer dat er een actief kind is */
function aanvullen(d) {
  const a = Object.assign(nieuwApparaat(), d);
  if (!a.kinderen || typeof a.kinderen !== 'object' || !Object.keys(a.kinderen).length) {
    const k = nieuwKind(); a.kinderen = { [k.id]: k }; a.actief = k.id;
  }
  for (const [id, k] of Object.entries(a.kinderen)) a.kinderen[id] = aanvullenKind({ ...k, id });
  if (!a.kinderen[a.actief]) a.actief = Object.keys(a.kinderen)[0];
  a.versie = VERSIE;
  return a;
}
function leesJSON(tekst) {
  if (tekst == null) return null;
  try { const d = JSON.parse(tekst); return d && typeof d === 'object' ? d : null; } catch (e) { return undefined; }   // undefined = kapot
}

/* Lees alles uit een bewaarplek. Geeft { data, bron } terug; bron zegt waar het vandaan kwam. */
export function laadVoortgang(plek) {
  const tekst = plek.lees(SLEUTEL);
  const nieuw = leesJSON(tekst);
  if (nieuw && nieuw.kinderen) return { data: aanvullen(nieuw), bron: SLEUTEL };
  if (nieuw === undefined || nieuw) {
    /* Kapotte gegevens: bewaar een kopie, zodat er nooit iets echt verloren gaat, en probeer daarna de oude sleutels */
    plek.schrijf(SLEUTEL + '-kapot-' + Date.now(), tekst);
  }
  for (const oud of OUDE_SLEUTELS) {
    const d = leesJSON(plek.lees(oud));
    if (d) {
      const data = nieuwApparaat();
      const k = uitOudFormaat(d, data.apparaat);
      data.kinderen = { [k.id]: k }; data.actief = k.id;
      plek.schrijf(SLEUTEL, JSON.stringify(data));   // overzetten; de oude sleutel blijft staan
      return { data, bron: oud };
    }
  }
  return { data: nieuwApparaat(), bron: null };
}

let plek = lokaleOpslag;
const A = laadVoortgang(plek).data;

/* De vaste code van dit apparaat */
export const APPARAAT = A.apparaat;
/* Het kind dat nu oefent */
export let S = A.kinderen[A.actief];

/* Schrijf alles weg zoals het is */
export function bewaar() { plek.schrijf(SLEUTEL, JSON.stringify(A)); }
/* Bewaar een wijziging van het kind dat nu oefent (en laat sync.js weten dat er iets te versturen is) */
let naBewaren = () => {};
export const bijBewaren = doe => { naBewaren = doe; };
export function save() {
  A.kinderen[S.id] = S;
  if (S.sync) S.sync.vuil = true;
  bewaar(); naBewaren();
}

/* ---------- de kinderen op dit apparaat ---------- */
export const kinderenHier = () => Object.values(A.kinderen);
export const geefKind = id => A.kinderen[id];
export function zetKind(kind) {
  A.kinderen[kind.id] = kind;
  if (S.id === kind.id) S = kind;
  bewaar();
}
/* Wie oefent er? */
export function kiesKind(id) { S = A.kinderen[id]; A.actief = id; bewaar(); }
/* Haal een kind van dit apparaat. Er blijft altijd minstens één (leeg) kind over. */
export function haalKindWeg(id) {
  delete A.kinderen[id];
  if (!Object.keys(A.kinderen).length) { const k = nieuwKind(); A.kinderen[k.id] = k; }
  if (S.id === id) kiesKind(Object.keys(A.kinderen)[0]); else bewaar();
}
/* Een nieuw apparaat begint met een naamloos kind. Zodra er echte kinderen zijn, is dat niet meer nodig. */
export function ruimLeegKindOp() {
  const echt = kinderenHier().filter(k => k.profile);
  if (echt.length) for (const k of kinderenHier()) if (!k.profile) haalKindWeg(k.id);
}
/* Uitgelogd: de kinderen blijven staan, maar horen niet meer bij een account */
export function vergeetSync() { for (const k of kinderenHier()) delete k.sync; bewaar(); }
/* Extra kopie voordat we iets samenvoegen wat niet terug te draaien is */
const KOPIE = SLEUTEL + '-voor-samenvoegen';
export function maakReservekopie() { plek.schrijf(KOPIE, JSON.stringify(A)); }
/* Weg ermee als de kinderen bij het uitloggen van het apparaat gehaald worden (alles staat dan in het account) */
export const wisReservekopie = () => inlogOpslag.removeItem(KOPIE);

/* Instellingen van dit apparaat (niet van een kind) */
export const apparaatInstelling = naam => A[naam];
export function zetApparaatInstelling(naam, waarde) { A[naam] = waarde; bewaar(); }

/* Alle voortgang van dit kind wissen, maar het profiel (naam, avatar, groep) en geluid houden */
export function wisVoortgang() {
  const k = nieuwKind(S.id);
  k.profile = S.profile; k.profielTijd = S.profielTijd; k.sound = S.sound;
  S = k; save();
}
