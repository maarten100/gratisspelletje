/* Maakt alle iconen uit iconen/icoon.svg:  npm run iconen

   Werkt alleen op een Mac: het gebruikt "sips", een hulpje dat op elke Mac staat. Alleen nodig als
   het icoon verandert. In icoon.svg moeten <rect id="achtergrond"> en <g id="zombie"> blijven staan.

   - logo.svg                      : alleen de zombie, voor in de bovenbalk van de app
   - icoon-192.png / icoon-512.png : gewoon icoon, met afgeronde hoeken
   - icoon-maskable-512.png        : vierkant met extra rand; Android knipt er zelf een vorm uit
   - apple-touch-icon.png (180)    : vierkant; iOS rondt zelf de hoeken af
   - delen.png (1200×630)          : plaatje bij een gedeelde link (WhatsApp, enz.) */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MAP = fileURLToPath(new URL('../iconen/', import.meta.url));
const svg = readFileSync(MAP + 'icoon.svg', 'utf8');
const zombie = svg.match(/<g id="zombie"[\s\S]*<\/g>(?=\s*<\/svg>)/)[0];
const paars = svg.match(/id="achtergrond"[^>]*fill="([^"]+)"/)[1];
const teken = (b, h, inhoud) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${b} ${h}" width="${b}" height="${h}">${inhoud}</svg>`;
/* vierkant, met de zombie op schaal s in het midden (het midden van de tekening is 257, 267) */
const vierkant = s => teken(512, 512, `<rect width="512" height="512" fill="${paars}"/><g transform="translate(256 256) scale(${s}) translate(-257 -267)">${zombie}</g>`);
const LETTER = `font-family="Arial Rounded MT Bold, Helvetica, Arial, sans-serif"`;
const delen = teken(1200, 630, `<rect width="1200" height="630" fill="${paars}"/><g transform="translate(20 50) scale(1.02)">${zombie}</g>
  <g fill="#fff" ${LETTER}><text x="560" y="270" font-size="86" font-weight="bold">Reken je Rot!</text>
  <text x="562" y="350" font-size="42">Gratis rekenen oefenen</text><text x="562" y="408" font-size="42">voor groep 1 tot en met 8</text></g>
  <text x="562" y="490" font-size="38" font-weight="bold" fill="#FFD75E" ${LETTER}>rekenjerot.nl</text>`);

writeFileSync(MAP + 'logo.svg', svg.replace('viewBox="0 0 512 512" width="512" height="512"', 'viewBox="40 78 434 372" width="434" height="372"').replace(/\s*<rect id="achtergrond"[^>]*\/>/, ''));
const tijdelijk = mkdtempSync(path.join(tmpdir(), 'iconen-'));
for (const [naam, tekst, maat] of [['icoon-192.png', svg, 192], ['icoon-512.png', svg, 512], ['icoon-maskable-512.png', vierkant(0.8), 512], ['apple-touch-icon.png', vierkant(0.94), 180], ['delen.png', delen, 0]]) {
  const bron = path.join(tijdelijk, 'bron.svg');
  writeFileSync(bron, tekst);
  execFileSync('sips', ['-s', 'format', 'png', ...(maat ? ['-z', maat, maat] : []), bron, '--out', MAP + naam].map(String), { stdio: 'ignore' });
  console.log('✓ iconen/' + naam);
}
rmSync(tijdelijk, { recursive: true });
