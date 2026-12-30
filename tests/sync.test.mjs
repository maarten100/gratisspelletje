/* Tests voor het synchroniseren: twee apparaten en een nagebootste server. */
import { nieuwKind, sterren, teller, vanRij, naarRij, voegLosKindToe } from '../js/kind.js';
import { syncKinderen } from '../js/sync.js';

/* Server die doet wat de database doet: versie telt op, en bijwerken kan alleen op de versie die je kent */
function nepServer() {
  const rijen = new Map();
  /* de database bewaart velden in een andere volgorde; dat bootsen we na */
  const kopie = x => JSON.parse(JSON.stringify(x, (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).reverse()) : v)));
  const s = {
    rijen, stuk: false, updates: 0, opgehaald: 0, tussendoor: null,
    voegToe(kind) { rijen.set(kind.id, { ...kopie(naarRij(kind, 'o')), versie: 1 }); },
    async leesVersies() { if (s.stuk) throw new Error('geen internet'); return [...rijen.values()].map(({ id, versie }) => ({ id, versie })); },
    verwijderd: [], async leesVerwijderd() { return s.verwijderd; },
    async leesKind(id) { s.opgehaald++; return rijen.has(id) ? kopie(rijen.get(id)) : null; },
    async werkBij(kind, versie) {
      if (s.tussendoor) { const t = s.tussendoor; s.tussendoor = null; await t(); }
      if (s.stuk) throw new Error('geen internet');
      const r = rijen.get(kind.id);
      if (!r || r.versie !== versie) return null;
      s.updates++;
      rijen.set(kind.id, { ...kopie(naarRij(kind, 'o')), versie: versie + 1 });
      return versie + 1;
    }
  };
  return s;
}
/* Een apparaat met zijn eigen opslag */
function nepApparaat(naam) {
  const m = new Map();
  return {
    alle: () => [...m.values()], geef: id => m.get(id), zet: k => { m.set(k.id, k); }, bewaar() {}, haalWeg: id => m.delete(id),
    verdien(id, n) { const k = m.get(id), t = k.tellers[naam] ??= { stars: 0, practice: 0, tests: 0, perfect: 0, games: 0, timed: 0 }; t.stars += n; t.practice++; if (k.sync) k.sync.vuil = true; }
  };
}

export async function testSync() {
  const fouten = [];
  const verwacht = (ok, tekst) => { if (!ok) fouten.push(tekst); };
  const server = nepServer(), a = nepApparaat('A'), b = nepApparaat('B');
  const noor = { ...nieuwKind('noor'), profile: { name: 'Noor', groep: 4, avatar: '🐼', methode: '' }, profielTijd: 1 };
  a.zet(noor); a.verdien('noor', 50); server.voegToe(a.geef('noor'));

  /* 1. Een nieuw apparaat krijgt het kind */
  await syncKinderen(server, a);
  verwacht(await syncKinderen(server, b) === true, 'nieuw apparaat merkt niet dat er een kind bij kwam');
  verwacht(b.geef('noor')?.profile.name === 'Noor' && sterren(b.geef('noor')) === 50, 'nieuw apparaat krijgt het kind niet goed');
  verwacht(server.updates === 0, `er wordt iets verstuurd terwijl er niets veranderd is (${server.updates})`);

  /* 2. Niets veranderd → niets ophalen of versturen */
  server.opgehaald = 0;
  verwacht(await syncKinderen(server, a) === false && server.opgehaald === 0 && server.updates === 0, 'onnodig dataverkeer');

  /* 3. Allebei offline geoefend → alles telt, niets dubbel, ook na nog een paar rondes */
  a.verdien('noor', 10); b.verdien('noor', 7);
  await syncKinderen(server, a); await syncKinderen(server, b); await syncKinderen(server, a);
  for (let i = 0; i < 3; i++) { await syncKinderen(server, b); await syncKinderen(server, a); }
  const serverSterren = () => sterren(vanRij(server.rijen.get('noor')));
  verwacht(sterren(a.geef('noor')) === 67 && sterren(b.geef('noor')) === 67 && serverSterren() === 67, `sterren kloppen niet: A ${sterren(a.geef('noor'))}, B ${sterren(b.geef('noor'))}, server ${serverSterren()} (moet 67 zijn)`);
  verwacht(server.updates === 2, `apparaten blijven elkaar bijwerken (${server.updates} keer verstuurd in plaats van 2)`);

  /* 4. Een ander apparaat is ons nét voor → opnieuw ophalen en alsnog versturen */
  a.verdien('noor', 1); b.verdien('noor', 2);
  server.tussendoor = () => syncKinderen(server, b);
  await syncKinderen(server, a); await syncKinderen(server, b);
  verwacht(serverSterren() === 70 && sterren(a.geef('noor')) === 70 && sterren(b.geef('noor')) === 70, `bij gelijktijdig versturen raakt iets kwijt (${serverSterren()} in plaats van 70)`);

  /* 5. Het kind oefent door terwijl er verstuurd wordt */
  a.verdien('noor', 5);
  server.tussendoor = async () => a.verdien('noor', 3);
  await syncKinderen(server, a);
  verwacht(a.geef('noor').sync.vuil === true, 'doorgeoefend tijdens versturen wordt vergeten');
  await syncKinderen(server, a);
  verwacht(serverSterren() === 78, `doorgeoefende sterren komen niet aan (${serverSterren()} in plaats van 78)`);

  /* 6. Internet valt weg → niets kwijt, later alsnog */
  a.verdien('noor', 2);
  server.tussendoor = async () => { server.stuk = true; };
  let gegooid = false;
  try { await syncKinderen(server, a); } catch { gegooid = true; }
  verwacht(gegooid && a.geef('noor').sync.vuil === true, 'mislukt versturen wordt vergeten');
  server.stuk = false; await syncKinderen(server, a);
  verwacht(serverSterren() === 80, 'na herstel van internet komt de voortgang niet aan');

  /* 7. Profiel gewijzigd → laatste wijziging komt overal aan */
  await syncKinderen(server, b);
  const kb = b.geef('noor'); kb.profile = { ...kb.profile, groep: 5 }; kb.profielTijd = 99; kb.sync.vuil = true;
  a.geef('noor').filter = 4;
  await syncKinderen(server, b); await syncKinderen(server, a);
  verwacht(a.geef('noor').profile.groep === 5 && a.geef('noor').filter === null, 'nieuwe groep komt niet aan');

  /* 8. "Dit is hetzelfde kind": los kind van apparaat B erbij, met tellers van hetzelfde apparaat */
  await syncKinderen(server, b);
  const los = { ...nieuwKind('los-kind-1234'), profile: { name: 'noortje', groep: 3, avatar: '🦊', methode: '' }, profielTijd: 500, dagen: ['2026-12-01'] };
  b.zet(los); b.verdien('los-kind-1234', 20);
  const samen = voegLosKindToe(b.geef('noor'), los); samen.sync = { ...samen.sync, vuil: true }; b.zet(samen);
  await syncKinderen(server, b); await syncKinderen(server, a);
  verwacht(sterren(a.geef('noor')) === 100 && teller(a.geef('noor'), 'practice') === 9, `los kind telt niet goed mee (${sterren(a.geef('noor'))} sterren, ${teller(a.geef('noor'), 'practice')} keer)`);
  verwacht(a.geef('noor').profile.name === 'Noor' && a.geef('noor').dagen.includes('2026-12-01'), 'naam of dagen kloppen niet na toevoegen van een los kind');

  /* 9. Verwijderd door de ouder of verzorger → ook weg van het andere apparaat, maar andere kinderen niet */
  const sem = { ...nieuwKind('sem'), profile: { name: 'Sem', groep: 5, avatar: '🦊', methode: '' }, profielTijd: 1 };
  server.voegToe(sem); await syncKinderen(server, a); await syncKinderen(server, b);
  server.rijen.delete('sem'); server.verwijderd = ['sem'];
  verwacht(await syncKinderen(server, b) === true && !b.geef('sem') && !!b.geef('noor'), 'een verwijderd kind blijft op een ander apparaat staan');
  await syncKinderen(server, a);

  /* 10. Kind om een andere reden niet meer in het account → blijft op het apparaat staan */
  server.rijen.clear(); await syncKinderen(server, a);
  verwacht(sterren(a.geef('noor')) === 100 && !a.geef('noor').sync, 'kind verdwijnt van het apparaat als het niet meer in het account staat');
  return fouten;
}
