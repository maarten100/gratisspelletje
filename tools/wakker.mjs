/* Houdt de twee Supabase-projecten wakker:  node tools/wakker.mjs

   Supabase zet een gratis project in slaap als het een week bijna niet gebruikt wordt. Daarom vraagt
   dit script de database een paar keer per dag of ze wakker is (functie wakker(), zie
   supabase/03-verwijderen.sql). GitHub draait dit vanzelf: .github/workflows/wakker.yml.
   Slaapt een project toch, dan mislukt dit script en stuurt GitHub een mail. */
import { readFileSync } from 'node:fs';

const config = readFileSync(new URL('../js/config.js', import.meta.url), 'utf8');
const projecten = [...config.matchAll(/url: '(https:\/\/[a-z0-9]+\.supabase\.co)', sleutel: '(sb_publishable_[^']+)'/g)];
if (projecten.length !== 2) { console.error('✗ Verwachtte 2 projecten in js/config.js'); process.exit(1); }

const uitslagen = await Promise.all(projecten.map(async ([, url, sleutel], i) => {
  const naam = i ? 'productie' : 'test';
  for (let poging = 1; ; poging++) {
    try {
      const r = await fetch(`${url}/rest/v1/rpc/wakker`, { method: 'POST', headers: { apikey: sleutel, 'Content-Type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(15000) });
      const tekst = await r.text();
      if (r.ok && tekst === 'true') { console.log(`✓ ${naam} is wakker`); return true; }
      throw new Error(`${r.status} ${tekst.slice(0, 150)}`);
    } catch (fout) {
      if (poging >= 3) { console.error(`✗ ${naam} (${url}) reageert niet: ${fout.message}\n  Slaapt het project? Open het op supabase.com en klik op Restore.`); return false; }
      await new Promise(k => setTimeout(k, 5000));
    }
  }
}));
process.exit(uitslagen.every(Boolean) ? 0 : 1);
