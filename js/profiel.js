/* Het formulier met naam, groep, methode en maatje. Gebruikt door het kind zelf (app.js) en in de
   omgeving voor ouders en verzorgers (account.js). */
import { GROEPEN, pick } from './kern.js';
import { KOPPELINGEN } from './koppelingen.js';
import { esc } from './scherm.js';

export const AVATARS = ['🦊', '🐼', '🦁', '🐸', '🐙', '🦄', '🐯', '🐵', '🐧', '🐢', '🚀', '🤖'];
export const leegProfiel = () => ({ name: '', groep: 5, avatar: pick(AVATARS), methode: '' });

const VOOR_KIND = { naam: 'Hoe heet je?', plek: 'Je voornaam', groep: 'In welke groep zit je?', methode: 'Welke rekenmethode gebruikt je school?', maatje: 'Kies je maatje' };
export const VOOR_VOLWASSENE = { naam: 'Voornaam of bijnaam van het kind', plek: 'Geen achternaam nodig', groep: 'Groep', methode: 'Rekenmethode op school', maatje: 'Maatje' };

export function profielVelden(p, t = VOOR_KIND) {
  const methodes = KOPPELINGEN.filter(k => k.kind === 'methode');
  return `<label>${t.naam}<input name="name" maxlength="20" required autocomplete="off" value="${esc(p.name)}" placeholder="${t.plek}"></label>
      <fieldset><legend>${t.groep}</legend><div class="grp">${GROEPEN.map(g => `<label class="g${g}"><input type="radio" name="groep" value="${g}" ${g === p.groep ? 'checked' : ''}><span>${g}</span></label>`).join('')}</div></fieldset>
      <label>${t.methode} <small class="muted">(mag je overslaan)</small>
        <select name="methode"><option value="">Weet ik niet / geen</option>${methodes.map(m => `<option value="${m.id}" ${p.methode === m.id ? 'selected' : ''}>${m.title}</option>`).join('')}</select></label>
      <fieldset><legend>${t.maatje}</legend><div class="av">${AVATARS.map(a => `<label><input type="radio" name="avatar" value="${a}" ${a === p.avatar ? 'checked' : ''}><span>${a}</span></label>`).join('')}</div></fieldset>`;
}
export function leesProfiel(form) {
  const f = new FormData(form);
  return { name: String(f.get('name')).trim().slice(0, 20) || 'Rekenaar', groep: +f.get('groep'), avatar: f.get('avatar'), methode: f.get('methode') || '' };
}
