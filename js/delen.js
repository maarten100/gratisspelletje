/* De deelknop voor ouders, verzorgers en leerkrachten (op #/ouders en in het account, niet bij het kind).

   Op een telefoon of tablet opent het deelmenu van het apparaat. Kan dat niet, dan zijn er een knop
   om de link te kopiëren en een link naar WhatsApp. We houden niet bij wie er deelt. Er wordt altijd
   het echte adres gedeeld, ook vanaf de testsite. Het plaatje bij de link is iconen/delen.png. */
import { NAAM, PRODUCTIE_DOMEIN } from './config.js';
import { $, esc } from './scherm.js';

const LINK = `https://${PRODUCTIE_DOMEIN}`;
const TEKST = `${NAAM} is een gratis app om te oefenen met rekenen, voor groep 1 tot en met 8. Zonder reclame, en je kunt meteen beginnen zonder account.`;
const metMenu = () => typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches;

export const deelHTML = () => `<section class="card delen"><img src="iconen/logo.svg" alt="" width="70" height="60">
  <div><b>Ken je iemand die hier ook iets aan heeft?</b><small>Deel ${esc(NAAM)} met een andere ouder, verzorger of leerkracht.</small></div>
  <div class="knoppen">${metMenu() ? '<button class="btn primary" id="deel">Delen</button>'
    : `<button class="btn primary" id="kopieer">Link kopiëren</button><a class="btn" href="https://wa.me/?text=${encodeURIComponent(TEKST + ' ' + LINK)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>`}</div>
  <p class="small" id="deel-klaar" role="status"></p></section>`;

export function startDelen() {
  const zeg = tekst => { const p = $('#deel-klaar'); if (p) p.textContent = tekst; };
  $('#deel')?.addEventListener('click', async () => {
    try { await navigator.share({ title: NAAM, text: TEKST, url: LINK }); } catch (e) { if (e.name !== 'AbortError') zeg(`Delen lukt hier niet. De link is ${LINK}`); }
  });
  $('#kopieer')?.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(`${TEKST} ${LINK}`); zeg('Gekopieerd! Plak het in een bericht.'); } catch { zeg(`Kopiëren lukt hier niet. De link is ${LINK}`); }
  });
}
