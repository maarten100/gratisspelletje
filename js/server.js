/* De verbinding met Supabase: inloggen, pincode en kindprofielen. Alleen dit bestand praat met de server.

   - Het Supabase-programma (js/vendor/supabase.js) wordt pas geladen als het nodig is. Een kind dat
     zonder account oefent, merkt er niets van en stuurt niets naar de server.
   - Wat wel en niet mag, bepaalt de database zelf (supabase/01-basis.sql).
   - Gaat er iets mis, dan gooit elke functie een Melding: een fout met een tekst die je kunt laten zien. */
import { SUPABASE } from './config.js';
import { inlogOpslag, zetApparaatInstelling } from './opslag.js';
import { naarRij } from './kind.js';

export class Melding extends Error {}
const GEEN_INTERNET = 'Dit lukt alleen met internet. Controleer je verbinding en probeer het opnieuw.';

/* ---------- verbinding ---------- */
let klant = null;
function laadProgramma() {
  if (window.supabase) return Promise.resolve();
  return new Promise((klaar, mislukt) => {
    const s = document.createElement('script');
    s.src = 'js/vendor/supabase.js';
    s.onload = klaar;
    s.onerror = () => { s.remove(); mislukt(new Melding(GEEN_INTERNET)); };
    document.head.appendChild(s);
  });
}
async function verbinding() {
  if (!klant) {
    await laadProgramma();
    klant ??= window.supabase.createClient(SUPABASE.url, SUPABASE.sleutel, {
      auth: { storage: inlogOpslag, storageKey: 'rekenjerot-inlog', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
    });
  }
  return klant;
}

/* Van een foutmelding van de server naar gewoon Nederlands */
export function vertaalFout(fout) {
  if (fout instanceof Melding) return fout;
  const code = fout?.code || '', tekst = String(fout?.message || '');
  if (fout?.name === 'AuthRetryableFetchError' || /fetch|network|load failed/i.test(tekst)) return new Melding(GEEN_INTERNET);
  if (code === 'otp_expired' || code === 'invalid_credentials') return new Melding('Deze code klopt niet of is verlopen. Controleer de code of vraag een nieuwe aan.');
  if (code === 'over_email_send_rate_limit') return new Melding('Er is net al een code verstuurd. Wacht een minuut en probeer het dan opnieuw.');
  if (code === 'over_request_rate_limit' || fout?.status === 429) return new Melding('Dat ging te vaak achter elkaar. Wacht een paar minuten en probeer het dan opnieuw.');
  if (code === 'email_address_invalid' || code === 'validation_failed') return new Melding('Dit e-mailadres klopt niet. Controleer of er geen typefout in staat.');
  if (code === 'P0001') return new Melding(tekst);   // tekst uit onze eigen database, bv. maximaal 10 kinderen
  if (code === '23505') return new Melding('Dit kind is al bewaard bij een account.');
  console.error('Onbekende serverfout', fout);
  return new Melding('Er ging iets mis bij het verbinden met de server. Probeer het later opnieuw.');
}
/* Voer een verzoek uit; geef de gegevens terug of gooi een Melding */
async function vraag(maak) {
  try {
    const { data, error } = await maak(await verbinding());
    if (error) throw error;
    return data;
  } catch (fout) { throw vertaalFout(fout); }
}

/* ---------- inloggen ---------- */
/* De ingelogde ouder of verzorger ({ id, email }), of null */
export async function ingelogd() {
  const { session } = await vraag(k => k.auth.getSession());
  return session ? { id: session.user.id, email: session.user.email } : null;
}
export const stuurCode = email => vraag(k => k.auth.signInWithOtp({ email, options: { shouldCreateUser: true } }));
export const controleerCode = (email, code) => vraag(k => k.auth.verifyOtp({ email, token: code, type: 'email' }));
/* Alleen op dit apparaat uitloggen. De voortgang op dit apparaat blijft staan. */
export async function logUit() {
  await vraag(k => k.auth.signOut({ scope: 'local' }));
  zetApparaatInstelling('account', null);
}

/* ---------- account ---------- */
/* { id, naam } of null als het account nog niet is ingericht. Het apparaat onthoudt dat er een account is. */
export async function leesAccount(id) {
  const rij = await vraag(k => k.from('ouders').select('id, naam').eq('id', id).maybeSingle());
  zetApparaatInstelling('account', rij ? { id: rij.id, naam: rij.naam } : null);
  return rij;
}
export const maakAccount = (id, naam) => vraag(k => k.from('ouders').insert({ id, naam }));

/* ---------- pincode (uitleg van de antwoorden: supabase/01-basis.sql) ---------- */
export const heeftPin = () => vraag(k => k.rpc('heeft_pin'));
export const controleerPin = pin => vraag(k => k.rpc('controleer_pin', { pin }));
export const zetPin = nieuw => vraag(k => k.rpc('zet_pin', { nieuw }));
export const wijzigPin = (oud, nieuw) => vraag(k => k.rpc('zet_pin', { nieuw, oud }));

/* ---------- kinderen ---------- */
export const leesKinderen = () => vraag(k => k.from('kinderen').select('id, naam, avatar, groep, methode').order('aangemaakt_op'));
export const bewaarKind = (kind, ouderId) => vraag(k => k.from('kinderen').insert(naarRij(kind, ouderId)));
export async function wijzigKind(id, p, tijd) {
  const rijen = await vraag(k => k.from('kinderen').update({ naam: p.name, avatar: p.avatar, groep: p.groep, methode: p.methode, profiel_tijd: tijd }).eq('id', id).select('id'));
  if (!rijen.length) throw new Melding('Dit kind staat niet meer in je account.');
}
