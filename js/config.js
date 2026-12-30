/* Instellingen op één plek.

   De naam van de app staat hier. Verander je hem, pas dan ook deze bestanden aan
   (die kunnen niet uit dit bestand lezen, omdat de browser ze vóór de code nodig heeft):
   - index.html      → <title>, apple-mobile-web-app-title en de tekst in de bovenbalk
   - manifest.json   → "name" en "short_name"  */

export const NAAM = 'Reken je Rot!';
export const LOGO = 'iconen/rekenzombie-logo.svg';   // het plaatje vóór de naam (gemaakt uit iconen/rekenzombie.svg met: npm run iconen)

/* Het echte adres. Op elk ander adres (de testsite, je eigen computer) toont de app een
   label "TEST", zodat je altijd ziet in welke omgeving je zit. */
export const PRODUCTIE_DOMEIN = 'rekenjerot.nl';
export const IS_TEST = typeof location !== 'undefined'
  && location.hostname !== PRODUCTIE_DOMEIN && location.hostname !== 'www.' + PRODUCTIE_DOMEIN;

/* Supabase: de server voor accounts. Test en productie hebben elk een eigen project, zodat
   proefaccounts nooit tussen echte gegevens komen. Deze sleutels zijn openbaar en mogen hier staan;
   de beveiliging zit in de database (supabase/01-basis.sql). Zet hier NOOIT een secret key. */
export const SUPABASE = IS_TEST
  ? { url: 'https://khdbmyonjysugfphybzk.supabase.co', sleutel: 'sb_publishable__nntnDQUighikazNN5tHJg_mLqN-SGg' }
  : { url: 'https://mrjowrnqvgehfjahhtrf.supabase.co', sleutel: 'sb_publishable_aX3JwrY1CsdWE3UhjoH6vg_hNxFNGYT' };

/* Voor de privacyverklaring (js/privacy.js): wie is verantwoordelijk, en op welk adres is die te bereiken? Openbaar.
   Het adres staat met [at] en [dot], zodat spamrobots het niet zo makkelijk vinden. */
export const VERANTWOORDELIJKE = 'M. Young';
export const CONTACT_MAIL = 'mcdjjunk [at] gmail [dot] com';

/* Donaties via bunq. Alleen tonen in de omgeving voor ouders en verzorgers, nooit in het deel van het kind. */
export const DONATIE_LINK = 'https://bunq.me/rekenjerot';
export const DONATIE_BEDRAGEN = [5, 10, 25];

/* Melding voor het kind "wil je je sterren bewaren?": na hoeveel keer oefenen, en na wegklikken pas weer na hoeveel dagen */
export const BEWAAR_MELDING_NA_KEER = 5;
export const BEWAAR_MELDING_OPNIEUW_NA_DAGEN = 7;

/* Melding "zet de app op je beginscherm": na hoeveel minuten in de app, en na "Later" pas weer na hoeveel dagen */
export const INSTALL_MELDING_NA_MINUTEN = 3;
export const INSTALL_MELDING_OPNIEUW_NA_DAGEN = 7;
