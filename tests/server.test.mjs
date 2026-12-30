/* Tests voor accounts, zonder echte server: past wat we versturen bij de database, en zijn foutmeldingen begrijpelijk? */
import { readFileSync } from 'node:fs';
import { naarRij, nieuwKind } from '../js/kind.js';
import { Melding, vertaalFout } from '../js/server.js';
import { CONTACT_MAIL, VERANTWOORDELIJKE } from '../js/config.js';

export function testServer() {
  const fouten = [];
  const verwacht = (ok, tekst) => { if (!ok) fouten.push(tekst); };
  const sql = readFileSync(new URL('../supabase/01-basis.sql', import.meta.url), 'utf8');

  /* de rij heeft precies de kolommen die een ouder of verzorger mag invullen */
  const mag = sql.match(/grant insert \(([^)]+)\) on public\.kinderen/)[1].split(',').map(x => x.trim()).sort().join();
  const kind = { ...nieuwKind('k1'), profile: { name: 'Noor', groep: 4, avatar: '🐼', methode: 'wig' }, profielTijd: 5, sound: false, filter: 3 };
  kind.tellers = { A: { stars: 12 } };
  const rij = naarRij(kind, 'o1');
  verwacht(Object.keys(rij).sort().join() === mag, `kolommen passen niet bij de database (${Object.keys(rij)})`);
  verwacht(rij.id === 'k1' && rij.ouder_id === 'o1' && rij.naam === 'Noor' && rij.voortgang.tellers.A.stars === 12, 'gegevens van het kind komen niet goed over');
  verwacht(!/sound|filter|profile/.test(JSON.stringify(rij)), 'er gaat meer naar de server dan nodig');

  /* ruim genoeg: een kind dat alles heeft geoefend past onder de grens van 300.000 tekens */
  for (let i = 0; i < 447; i++) kind.ex['domein.categorie.oefening-met-lange-naam-' + i] = { n: 9999, ok: 9999, last: Array(10).fill(1) };
  for (let i = 0; i < 400; i++) kind.dagen.push('2026-01-01');
  for (let i = 0; i < 50; i++) kind.history.push({ id: 'x'.repeat(36), t: 1e12, title: 'y'.repeat(80), score: 10, total: 10, cijfer: 10, date: '2026-01-01', sec: 100 });
  const lengte = JSON.stringify(naarRij(kind, 'o1').voortgang).length;
  verwacht(lengte < 150000, `volle voortgang is te groot voor de database (${lengte})`);

  /* Op rekenjerot.nl mogen accounts niet online zonder dat duidelijk is wie verantwoordelijk is (AVG).
     In de productie-repo houdt deze test het online zetten dan tegen; op de testsite is het alleen een herinnering. */
  if (!VERANTWOORDELIJKE || !/^\S+ \[at\] \S+ \[dot\] \S+$/.test(CONTACT_MAIL)) {
    const tekst = 'privacyverklaring: naam en contactadres ontbreken nog (js/config.js)';
    if (process.env.GITHUB_REPOSITORY === 'maarten100/rekenjerot') fouten.push(tekst); else console.log('\n   ! ' + tekst + ' — nodig vóór rekenjerot.nl');
  }

  /* elke fout wordt een Melding in gewoon Nederlands */
  const origineel = console.error; console.error = () => {};
  for (const [fout, stuk] of [
    [{ code: 'otp_expired' }, 'klopt niet of is verlopen'], [{ name: 'AuthRetryableFetchError' }, 'internet'], [new TypeError('Failed to fetch'), 'internet'],
    [{ code: 'over_email_send_rate_limit', status: 429 }, 'Wacht een minuut'], [{ code: 'P0001', message: 'Maximaal 10 kinderen per account' }, 'Maximaal 10'],
    [{ message: 'iets vreemds' }, 'ging iets mis']
  ]) {
    const m = vertaalFout(fout);
    verwacht(m instanceof Melding && m.message.includes(stuk), `onduidelijke melding bij ${JSON.stringify(fout)}: ${m.message}`);
  }
  console.error = origineel;
  return fouten;
}
