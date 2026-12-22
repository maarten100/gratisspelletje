/* Krijgt elke browser de juiste uitleg om de app te installeren of een bladwijzer te maken? */
import { installSoort, isComputer, isMac } from '../js/installeren.js';

const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ', WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) ';
const KIT = 'AppleWebKit/605.1.15 (KHTML, like Gecko) ', CHROME = 'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 ';
const GEVALLEN = [
  /* naam, userAgent, platform, aanraakpunten, browser biedt installeren aan, verwacht, computer? */
  ['Chrome op Mac', MAC + CHROME + 'Safari/537.36', 'MacIntel', 0, true, 'knop', true],
  ['Chrome op Mac zonder installeren', MAC + CHROME + 'Safari/537.36', 'MacIntel', 0, false, 'bladwijzer', true],
  ['Edge op Windows', WIN + CHROME + 'Safari/537.36 Edg/140.0', 'Win32', 0, true, 'knop', true],
  ['Windows met aanraakscherm', WIN + CHROME + 'Safari/537.36', 'Win32', 10, false, 'bladwijzer', true],
  ['Safari 18 op Mac', MAC + KIT + 'Version/18.0 Safari/605.1.15', 'MacIntel', 0, false, 'dock', true],
  ['Safari 16 op Mac', MAC + KIT + 'Version/16.6 Safari/605.1.15', 'MacIntel', 0, false, 'bladwijzer', true],
  ['Firefox op Mac', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:140.0) Gecko/20100101 Firefox/140.0', 'MacIntel', 0, false, 'bladwijzer', true],
  ['iPad (doet zich voor als Mac)', MAC + KIT + 'Version/18.0 Safari/605.1.15', 'MacIntel', 5, false, 'ios', false],
  ['iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) ' + KIT + 'Version/18.0 Mobile/15E148 Safari/604.1', 'iPhone', 5, false, 'ios', false],
  ['Chrome op Android', 'Mozilla/5.0 (Linux; Android 10; K) ' + CHROME + 'Mobile Safari/537.36', 'Linux armv81', 5, true, 'knop', false],
  ['Firefox op Android', 'Mozilla/5.0 (Android 15; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0', 'Linux armv81', 5, false, null, false]
];

export function testInstalleren() {
  const fouten = [];
  for (const [naam, userAgent, platform, maxTouchPoints, knop, soort, computer] of GEVALLEN) {
    const nav = { userAgent, platform, maxTouchPoints };
    if (installSoort(nav, knop) !== soort) fouten.push(`${naam}: ${installSoort(nav, knop)} in plaats van ${soort}`);
    if (isComputer(nav) !== computer) fouten.push(`${naam}: wordt ${computer ? 'niet' : 'ten onrechte'} als computer gezien`);
  }
  if (!isMac({ platform: 'MacIntel' }) || isMac({ platform: 'Win32' })) fouten.push('Mac en Windows worden verwisseld (Cmd of Ctrl)');
  return fouten;
}
