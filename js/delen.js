/* De deelknop voor ouders, verzorgers en leerkrachten (op #/ouders en in het account, niet bij het kind).

   Opent het deelmenu van het apparaat zelf. Dat mag van browsers alleen op een beveiligde site
   (https), en niet elke browser op een computer heeft het. Dan kopieert de knop de link. We houden niet bij wie er deelt. Er wordt altijd
   het echte adres gedeeld, ook vanaf de testsite. Het plaatje bij de link is iconen/delen-rekenzombie.png. */
import { NAAM, PRODUCTIE_DOMEIN } from './config.js';
import { $, esc } from './scherm.js';

const LINK = `https://${PRODUCTIE_DOMEIN}`;
const TEKST = `${NAAM} is een gratis app om te oefenen met rekenen, voor groep 1 tot en met 8. Zonder reclame, en je kunt meteen beginnen zonder account.`;

export const deelHTML = () => `<section class="card delen"><img src="iconen/rekenzombie-logo.svg" alt="" width="70" height="60">
  <div><b>Ken je iemand die hier ook iets aan heeft?</b><small>Deel ${esc(NAAM)} met een andere ouder, verzorger of leerkracht.</small></div>
  <button class="btn primary" id="deel">Delen</button>
  <p class="small" id="deel-klaar" role="status"></p></section>`;

export function startDelen() {
  $('#deel')?.addEventListener('click', async () => {
    const zeg = tekst => { const p = $('#deel-klaar'); if (p) p.textContent = tekst; };
    if (navigator.share) {
      try { await navigator.share({ title: NAAM, text: TEKST, url: LINK }); return; } catch (e) { if (e.name === 'AbortError') return; }   // AbortError = zelf weggetikt
    }
    zeg(await kopieer(`${TEKST} ${LINK}`) ? 'De link is gekopieerd. Plak hem in een bericht.' : `Delen lukt hier niet. De link is ${LINK}`);
  });
}
async function kopieer(tekst) {
  try { await navigator.clipboard.writeText(tekst); return true; } catch { /* dan op de oude manier, die werkt ook zonder https */ }
  const v = document.createElement('textarea');
  v.value = tekst; v.style.cssText = 'position:fixed;opacity:0';
  document.body.appendChild(v); v.select();
  try { return document.execCommand('copy'); } catch { return false; } finally { v.remove(); }
}
