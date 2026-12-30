/* "Wie gaat er rekenen?": op een apparaat met meer kinderen kiest elk kind zijn eigen maatje. */
import { $, esc } from './scherm.js';
import { S, kiesKind, kinderenHier } from './opslag.js';
import { sterren } from './kind.js';

let gekozen = false;
const echt = () => kinderenHier().filter(k => k.profile);
export const meerKinderen = () => echt().length > 1;
/* Vragen bij het openen van de app, en opnieuw na inloggen of koppelen */
export function moetKiezen() {
  if (!meerKinderen()) { if (S.profile) gekozen = true; return false; }
  return !gekozen;
}
export const opnieuwKiezen = () => { gekozen = false; };

export function viewKiezen(verder) {
  $('#app').innerHTML = `<h1 class="wie-kop">Wie gaat er rekenen?</h1>
    <div class="wie">${echt().map(k => `<button class="card" data-id="${esc(k.id)}"><span class="emoji">${esc(k.profile.avatar)}</span><b>${esc(k.profile.name)}</b><small>⭐ ${sterren(k)}</small></button>`).join('')}</div>`;
  $('.wie').addEventListener('click', e => {
    const id = e.target.closest('[data-id]')?.dataset.id;
    if (!id) return;
    kiesKind(id); gekozen = true; verder();
  });
}
