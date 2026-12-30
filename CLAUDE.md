# Reken je Rot! — projectbrief voor Claude Code

Dit bestand beschrijft het project, de beslissingen die al genomen zijn en de werkwijze.
Lees het helemaal voordat je iets aanpast, en houd het bij als er beslissingen bijkomen.

## Over mij en hoe we samenwerken

- Ik ben Maarten. Ik heb **geen programmeerervaring**. Leg dus in gewoon Nederlands uit wat je doet en waarom, zonder jargon.
- Communiceer in het **Nederlands**. Code-commentaar ook in het Nederlands (zoals nu al).
- Niet alle kinderen hebben ouders: zeg **altijd "ouder(s) of verzorger(s)"**, nooit alleen "ouders" of "papa of mama". In de app bijvoorbeeld "je ouder of verzorger", "ouders en verzorgers".
- Werk **per fase** (zie hieronder). Maak aan het eind van elke fase een korte samenvatting: wat is er veranderd, hoe kan ik het testen, wat moet ik zelf doen. Wacht dan op mijn akkoord voordat je aan de volgende fase begint.
- Alles wat ik **zelf** moet doen (Supabase-dashboard, DNS bij TransIP, instellingen op GitHub), leg je stap voor stap uit, met waar ik moet klikken.
- Kies steeds de **eenvoudigste oplossing** die werkt en die ik later nog kan onderhouden. Geen frameworks of tools als het niet nodig is.
- Maak kleine commits met duidelijke berichten, zodat we altijd terug kunnen.
- **Git en GitHub doet Claude.** Ik heb pushen en pull requests één keer zelf gedaan en begrijp het. Claude doet de git- en GitHub-stappen: branches maken, commits, pushen en de pull request openen.
- **Claude merget nooit zelf naar `main`.** Voordat iets naar `main` gaat:
  1. start Claude een lokale testversie en vertelt hoe ik die open, op mijn Mac en op mijn telefoon of tablet (op hetzelfde wifi);
  2. geeft Claude me een korte testlijst: wat ik moet uitproberen;
  3. wacht Claude tot ik zeg dat het goed is.
  Pas daarna opent Claude de pull request, en ik merge hem zelf op github.com.
- Bij elke pull request legt Claude in één of twee zinnen uit wat erin zit.
- Werk op een aparte branch per fase, nooit direct op `main`.

## Wat het is

Een gratis reken-oefensite en PWA voor Nederlandse basisschoolkinderen (groep 1 t/m 8).
Het begon om mijn zoon te helpen met rekenen; nu wil ik dat veel meer kinderen het kunnen gebruiken.

- **Nieuwe naam:** Reken je Rot! (de huidige app heet nog "Rekenraket"). Zet de naam op één centrale plek in de code, zodat hij makkelijk aan te passen is.
- **Productie:** rekenjerot.nl (GitHub Pages, DNS bij TransIP).
- **Test:** gratisspelletje.com (GitHub Pages, DNS bij TransIP). Hier draait nu de huidige versie.
- **GitHub-account:** maarten100. Huidige repo: `gratisspelletje`.

## Inhoud van de app

- 5 domeinen (Automatiseren, Getallen, Meten, Verhoudingen, Verbanden), 21 categorieën, 447 oefensoorten met willekeurig gegenereerde sommen, hints en uitleg.
- Modi: oefenen (hint na fout), op tijd (timer), toets (cijfer + nakijklijst).
- Koppelingen per blok voor de methodes Wereld in getallen, Pluspunt en Getal & Ruimte Junior, en toetstraining voor Cito LIB en IEP (`KOPPELINGEN`).
- Motivatie: sterren, dagen op rij, badges, "beheerst" (laatste 8+ pogingen ≥ 80% in één keer goed).
- 5 korte rekenspelletjes (Tafelrace, Ballonnen, Memory, Groter of kleiner, Getallenlijn).
- Eén profiel per apparaat (nog geen accounts).

**Belangrijk:** bestaande gebruikers hebben voortgang in localStorage (`rekenraket-v2`, in fase 1 overgenomen in `rekenjerot-v3`, in fase 2a in `rekenjerot-v4`). Die mag nooit verloren gaan.

## Opbouw van de code (na fase 1)

Gewone bestanden zonder bouwstap: wat in de map staat, is wat er online komt.

```
index.html            kop, bovenbalk en de links naar CSS en js/app.js
manifest.json         PWA: naam, kleuren, iconen
sw.js                 service worker (offline). VERSIE + lijst BESTANDEN
css/                  basis.css + één bestand per domein
js/config.js          naam, logo, productiedomein (IS_TEST)
js/kern.js            hulpfuncties, vraag-bouwers (vraagformaat staat hier), register EX/CATS/DOMAINS
js/domeinen/*.js      getallen, bewerkingen, meten, verhoudingen, verbanden (registreren zich met defCat)
js/oefeningen.js      laadt alle domeinen; volgorde = volgorde in de app
js/koppelingen.js     KOPPELINGEN: methodeblokken en toetstraining
js/spellen.js         de rekenspelletjes (GAMES)
js/kind.js            gegevensformaat van één kind, overzetten van oude versies, samenvoegregels
js/opslag.js          opslaglaag: S (het actieve kind), save(), apparaatcode, migratie van oude sleutels
js/voortgang.js       dagen op rij, sterren, tellers, toetsgeschiedenis, record(), mastery()
js/scherm.js          $, $$, esc, fr, geluid, confetti, bovenbalk
js/installeren.js     installeren of bladwijzer: blokje op start en melding, per browser
js/delen.js           deelknop voor volwassenen (#/ouders en account)
js/profiel.js         formulier met naam, groep, methode en maatje (kind én volwassene)
js/server.js          verbinding met Supabase; het enige bestand dat met de server praat
js/sync.js            synchroniseren tussen apparaat en account (uitleg staat bovenin)
js/kiezen.js          "Wie gaat er rekenen?" op een apparaat met meer kinderen
js/privacy.js         de privacyverklaring (#/privacy). Aanpassen zodra we iets anders bewaren of een andere dienst gebruiken
js/account.js         omgeving voor ouders en verzorgers (#/account): ouderpoort, inloggen, pincode, kinderen
js/vendor/supabase.js het Supabase-programma (supabase-js 2.120.0), niet zelf aanpassen
js/speler.js          de sommen-speler (WIDGETS per vraagtype, runSession)
js/app.js             router en schermen; startpunt
iconen/               rekenzombie.svg is de bron; rekenzombie-logo.svg, PNG's en delen-rekenzombie.png komen eruit (npm run iconen, alleen op een Mac)
supabase/             01-basis.sql (tabellen + beveiliging), 02-controle.sql (test daarvan), 03-verwijderen.sql, inlogmail, instellingen.md (dashboard)
tests/                npm test
tools/server.mjs      npm start → http://localhost:8000
tools/wakker.mjs      houdt de Supabase-projecten wakker (draait via .github/workflows/wakker.yml)
.github/workflows/    website.yml: tests + automatisch online zetten
```

- Modules importeren expliciet wat ze gebruiken. Domeinbestanden mogen geen browser-dingen (document, localStorage) gebruiken bij het laden, anders werken de tests niet.
- **Opslag:** alleen `js/opslag.js` leest/schrijft. Sleutel `rekenjerot-v4` (met `versie`): een apparaatcode, het actieve kind en één of meer kinderen (formaat in `js/kind.js`). De oude sleutels `rekenjerot-v3` en `rekenraket-v2` worden bij de eerste keer overgenomen en **nooit gewist** (reservekopie). Kapotte gegevens worden apart bewaard (`rekenjerot-v4-kapot-<tijd>`).
- Sterren en tellers (aantal keer geoefend, toetsen, ...) staan **per apparaat** in `tellers`; lees ze altijd via `aantalSterren()` en `aantal()` uit `voortgang.js`, nooit rechtstreeks. Dagen op rij worden berekend uit de lijst `dagen`.
- **Service worker:** netwerk eerst, cache als terugval. Nieuw bestand? Zet het in `BESTANDEN` in `sw.js` (de test controleert dit) en verhoog `VERSIE`.
- **Naam wijzigen:** `js/config.js`, `index.html` (title, apple-mobile-web-app-title, bovenbalk) en `manifest.json`.

### Tests (`npm test`)
1. Elke oefening maakt 200 vragen: geen NaN, antwoord past bij het type, goede keuze staat ertussen.
2. Alle ID's in `KOPPELINGEN` bestaan.
3. Vingerafdruk (`tests/vingerafdruk.json`): met vast toeval moeten alle oefeningen dezelfde sommen maken, en de categorievolgorde moet gelijk blijven. Bewust een oefening toegevoegd of veranderd? Dan `npm test -- --bewaar`.
4. Opslag: oude voortgang (versie 2 en 3) komt goed over, reservekopieën blijven staan.
   4b. Samenvoegen: niets telt dubbel, niets raakt kwijt, A+B = B+A.
5. PWA: alle bestanden staan in de offline-lijst, alle iconen bestaan.
6. Installeren: elke browser krijgt de juiste uitleg.
7. Accounts: wat we versturen past bij de database, foutmeldingen zijn begrijpelijk.
8. Synchroniseren: twee apparaten en een nagebootste server, met wegvallend internet en gelijktijdig versturen.

### Nog open
- **Mail ontvangen op @rekenjerot.nl werkt niet:** het MX-record wijst naar `@`, en dat is GitHub Pages, geen mailserver. Versturen (via Lettermint) werkt wel. Oplossen als er een contactadres komt, bijvoorbeeld voor de privacyverklaring (stap 2e).
- **Supabase zet een gratis project in slaap na een week met te weinig gebruik.** `wakker.yml` geeft vier keer per dag een seintje aan beide projecten. Helemaal zeker is alleen een betaald project. Slaapt het toch: dashboard → project → Restore.
- De voortgang wissen van een kind dat in een account staat kan niet los; de wisknop is bij zo'n kind verborgen, omdat synchroniseren alles zou terughalen. Alternatief: het kind verwijderen en opnieuw toevoegen.

## Omgevingen

| | Test | Productie |
|---|---|---|
| Adres | gratisspelletje.com | rekenjerot.nl |
| GitHub-repo | `maarten100/gratisspelletje` | `maarten100/rekenjerot` |
| Wordt bijgewerkt bij | merge/push naar `main` van gratisspelletje | `git push productie main` |
| Label in de app | TEST | geen |

- Werkwijze: branch → lokaal testen door Maarten → pull request (tests draaien automatisch) → Maarten merget naar `main` → staat op de testsite → bevalt het en zegt Maarten "zet live", dan `git push productie main` → staat op rekenjerot.nl.
- Beide repo's gebruiken dezelfde `.github/workflows/website.yml` (Pages-bron: "GitHub Actions"). Het domein staat in de repo-instellingen, niet in een bestand. Het `CNAME`-bestand wordt daardoor niet meer gebruikt.
- Waarom twee repo's: GitHub Pages geeft één website per repo.

## Beslissingen

### Accounts en voortgang
- **Een kind moet direct kunnen beginnen, zonder account.** Voortgang wordt eerst lokaal opgeslagen.
- Een account is optioneel en wordt aangemaakt door een **ouder** (e-mail, het liefst met een inloglink zonder wachtwoord). Kinderen hebben geen e-mail of eigen account.
- Na een paar sessies verschijnt een vriendelijke melding voor het kind ("Wil je je sterren bewaren, ook op een andere tablet? Vraag het aan je ouder of verzorger"). Die leidt naar een **ouderpoort**. Gebruik daarvoor **geen rekensom** (kinderen kunnen rekenen!), maar bijvoorbeeld een voluit geschreven woord typen of een knop drie seconden ingedrukt houden.
- Bij het aanmaken van een account herkent de app de lokale voortgang en biedt aan die over te zetten naar een kindprofiel.
- Een ouder kan **meerdere kindprofielen** hebben (voornaam of bijnaam, avatar, groep, methode). Op een gedeeld apparaat kiest het kind zijn eigen avatar.
- De **ouderomgeving** zit achter een **pincode** die de ouder instelt.
- **Apparaten koppelen:** de ouder logt één keer in op een apparaat, daarna blijft het gekoppeld. Extra optie: een tijdelijke koppelcode of QR-code uit de ouderomgeving, zodat de ouder zijn e-mail niet op elk apparaat hoeft te gebruiken.
- **Lokaal blijft de basis:** de app werkt ook offline en synchroniseert zodra er verbinding is. Ontwerp duidelijke samenvoegregels voor als twee apparaten offline geoefend hebben (bijvoorbeeld: per oefening de record met de meeste pogingen, geschiedenis samenvoegen zonder dubbelingen, sterren niet dubbel tellen). Beschrijf de gekozen regels in dit bestand.
- **Samenvoegregels** (gebouwd in `js/kind.js`, getest in `tests/samenvoegen.test.mjs`):
  - per oefening telt de versie met de **meeste pogingen**;
  - **sterren en tellers**: elk apparaat houdt ze apart bij; per apparaat telt het hoogste getal, het totaal is de optelsom. Zo telt niets dubbel;
  - **dagen**: de dagen waarop geoefend is worden samengevoegd, elke dag één keer; "dagen op rij" wordt daaruit berekend. Badges kijken naar de langste reeks ooit, zodat een verdiende badge niet verdwijnt;
  - **toetsgeschiedenis**: samengevoegd zonder dubbelingen (elke toets heeft een eigen id), maximaal 50;
  - **records** (toetscijfer, op tijd, spelletjes): het beste telt (bij Memory is lager beter);
  - **naam, avatar, groep, methode**: de laatste wijziging telt;
  - **geluid en filter** blijven per apparaat.
- **Backend:** Supabase, **EU-regio**, gratis tier. Row Level Security is verplicht: een ouder ziet alleen zijn eigen kinderen.
- **Privacy (AVG, kinderen):** sla zo weinig mogelijk op over een kind. Geen achternaam, geen geboortedatum, alleen voornaam/bijnaam, avatar, groep, methode en voortgang. Een ouder moet een kindprofiel en het hele account zelf kunnen verwijderen. Geen tracking, geen advertenties, geen cookies behalve wat strikt nodig is voor het inloggen. Schrijf een begrijpelijke privacyverklaring.

### Omgeving voor ouders en verzorgers
- Bewust klein gehouden: inloggen, kinderen toevoegen, wijzigen en verwijderen, apparaten koppelen, account verwijderen en doneren.
- **Geen voortgangsoverzicht en geen klaargezette oefeningen** (besluit 2026-12-30): te ingewikkeld voor wat het oplevert. Ouders en verzorgers kijken met het kind mee op "Mijn voortgang".

### Overig
- **Donaties:** via `https://bunq.me/rekenjerot`, alleen in de omgeving voor ouders en verzorgers (`#/account`, achter de pincode). Donatieknoppen komen **nooit** in het deel dat het kind ziet, ook niet op `#/ouders`, want daar kan een kind zo heen. Link en bedragen staan in `js/config.js`. De officiële bunq-knop gebruiken we niet: die bevat een trackingcode. De betaalpagina in de app tonen kan niet; bunq staat dat niet toe.
- **Leerkrachtomgeving:** komt later. Houd er in het datamodel rekening mee dat het later kan, maar bouw het niet.
- **Spellen:** later meer korte rekenspelletjes, in dezelfde stijl als de huidige.

## Fases

### Fase 1 — Fundament
1. Splits `index.html` op in losse bestanden: CSS per onderdeel, JavaScript-modules per domein, spellen, koppelingen, de app (routes en schermen), de sommen-speler en een opslaglaag. Voorkeur: gewone ES-modules zonder bouwstap, tenzij je een goede reden hebt.
2. Voeg tests toe die je zonder browser kunt draaien:
   - elke oefening (`EX`) genereert 200 keer een geldige vraag (geen `NaN`, antwoord past bij het type, keuzevragen bevatten het goede antwoord);
   - alle oefening-ID's in `KOPPELINGEN` bestaan echt.
   Draai deze tests vóór en na het opsplitsen: het gedrag mag niet veranderen.
3. Maak er een echte PWA van: `manifest.json` met iconen (ook PNG's voor Android en iOS), een werkende service worker met offline-caching en versiebeheer zodat updates goed doorkomen.
4. Zet alle opslag achter één opslaglaag, zodat lokaal en later de server uitwisselbaar zijn. Migreer de bestaande sleutel `rekenraket-v2` zonder dat er voortgang verloren gaat.
5. Voer de nieuwe naam "Reken je Rot!" door (centraal instelbaar).
6. Zet de omgevingen op: de test op gratisspelletje.com, productie op rekenjerot.nl. Stel de eenvoudigste opzet voor die ik kan begrijpen (bijvoorbeeld één repo met een testbranch en een productiebranch die automatisch naar de juiste site gaan) en leg uit wat ik bij GitHub en TransIP moet doen.

### Fase 2 — Accounts
Supabase-project (ik maak het aan met jouw uitleg), datamodel, inloggen voor ouders/verzorgers, kindprofielen, pincode, ouderpoort, apparaten koppelen, synchroniseren met samenvoegregels, en het overzetten van lokale voortgang bij de eerste login. Pas de privacytekst aan.

### Fase 3 — vervallen
Was: voortgang per kind en oefeningen klaarzetten in de omgeving voor ouders en verzorgers. Geschrapt op 2026-12-30. Kind en account verwijderen is al gedaan in stap 2e.

### Fase 4 — Uitbreiden
Meer korte rekenspelletjes en oefenvormen. Later eventueel de leerkrachtomgeving en een donatieoptie.

## Logboek van beslissingen

(Vul hier aan wat we onderweg besluiten, met datum.)

- **2026-11-10 — Fase 1**
  - Gewone ES-modules zonder bouwstap; opgesplitst langs de bestaande blokken. Tests bewijzen dat alle 447 oefeningen precies dezelfde sommen maken als vóór het opsplitsen.
  - Opslag onder nieuwe sleutel `rekenjerot-v3`; `rekenraket-v2` blijft altijd staan als reservekopie.
  - Service worker met netwerk-eerst (updates komen meteen door; offline uit de cache).
  - PNG-iconen worden met `npm run iconen` gemaakt uit `iconen/rekenzombie.svg`.
  - Omgevingen: twee repo's (test en productie) met dezelfde GitHub Actions-workflow. Live zetten op productie is een bewuste stap (`git push productie main`).
  - De badge "Rekenraket" (alles van je groep beheerst) houdt zijn naam.
  - Op elk adres behalve rekenjerot.nl toont de app een label TEST.
  - Pushen en pull requests doet Maarten zelf, met uitleg.
- **2026-11-14 — Productie en werkwijze**
  - Voortgang van gratisspelletje.com hoeft niet mee naar rekenjerot.nl: daar zijn vrijwel geen gebruikers. Geen overzetknop nodig.
  - Claude doet voortaan branches, commits, pushen en de pull request; Maarten test eerst lokaal (Mac en telefoon/tablet op hetzelfde wifi) en merget zelf.
  - `npm start` toont ook het wifi-adres, zodat de testversie op telefoon of tablet te openen is.
- **2026-11-21 — Fase 2: keuzes en stap 2a**
  - Fase 2 in vijf stappen, elk met eigen branch, test en pull request: 2a opslag klaar voor samenvoegen; 2b Supabase inrichten; 2c ouderpoort, inloggen, pincode, kindprofielen en overzetten; 2d synchroniseren, kind kiezen op gedeeld apparaat, koppelcode; 2e privacyverklaring en ouderpagina.
  - Inloggen alleen met een **code van 6 cijfers** in de mail, geen inloglink (een link opent op iPad in Safari in plaats van in de geïnstalleerde app).
  - **Twee Supabase-projecten**: één voor test (gratisspelletje.com), één voor productie (rekenjerot.nl).
  - **Ouderpoort**: knop 3 seconden ingedrukt houden (ook met toetsenbord; zonder tekstselectie of menu op iPad).
  - Het Supabase-programma staat in de eigen map (niet van een andere website laden): werkt offline, geen derde partij.
  - Altijd "ouder(s) of verzorger(s)" zeggen.
  - Opslag versie 4 (`rekenjerot-v4`) met apparaatcode, meerdere kinderen en samenvoegregels.
  - Melding "zet op je beginscherm": na 3 minuten in de app, niet midden in een oefening of spel, en na "Later" pas weer na 7 dagen (instelbaar in `js/config.js`). Alleen als installeren op dat apparaat kan (Android/Chrome: knop Installeren; iPhone/iPad: uitleg met Deel → Zet op beginscherm). Icoon is nog een plaatshouder.
- **2026-12-22 — Installeren op een computer**
  - Op een computer zegt het blokje "Zet Reken je Rot! op je computer": Chrome/Edge een knop Installeren, Safari op de Mac uitleg voor het Dock, andere browsers een bladwijzer (Cmd/Ctrl + D). Een website mag zelf geen bladwijzer maken.
  - De melding na 3 minuten komt nu ook in Safari en Firefox op een computer.
  - Op een computer is het blokje weg te klikken (kruisje, of "Gelukt!" in de melding). Daarna komen blokje en melding daar niet meer terug.
  - Idee voor later: een deelknop voor ouders, verzorgers en leerkrachten op de pagina voor volwassenen.
- **2026-12-22 — Stap 2b: database**
  - Tabellen: `ouders`, `kinderen` (voortgang als één blok, `versie` telt op bij elke wijziging), `apparaten`, `koppelcodes`. SQL wordt met de hand uitgevoerd in Supabase: eerst test, dan productie.
  - Een met een koppelcode gekoppeld apparaat krijgt een account zonder e-mail (anonymous sign-in). Het ziet alleen dat ene gezin en mag voortgang en profiel bijwerken, maar geen kinderen toevoegen of verwijderen.
  - Pincode: 4 cijfers, versleuteld en alleen op de server te controleren; 5 keer fout = 15 minuten dicht. Vergeten: opnieuw inloggen met de mailcode. De pincode houdt kinderen buiten de ouderomgeving; het is geen tweede slot tegen iemand met technische kennis op hetzelfde apparaat.
  - Koppelcode: 8 tekens (bv. K7WD-3MPX), 10 minuten geldig, één keer te gebruiken. Maximaal 10 kinderen per account.
  - Inlogmails gaan via **Lettermint** (Europees, gratis tot 300 mails per maand), ingesteld als SMTP-server in Supabase. TransIP-mail (€ 7,99 p.m.) was te duur voor alleen inlogcodes. Is de limiet bereikt, dan komen er geen codes meer aan: houd het aantal in de gaten bij groei. De SMTP-sleutel staat alleen in Supabase, nooit in de repo of de chat.
  - Beide Supabase-projecten zijn ingericht volgens `supabase/instellingen.md`; de controle van de beveiliging slaagt in allebei en de inlogcode komt aan. Wijzig je iets in het ene project, doe het dan ook in het andere.
- **2026-12-30 — Stap 2c: inloggen en kindprofielen**
  - Alles voor ouders en verzorgers staat onder `#/account`. Zodra je weggaat, gaat het weer op slot. Niet ingelogd: ouderpoort (3 seconden drukken), e-mail, code. Ingelogd: pincode.
  - Na inloggen met een mailcode is de pincode niet nodig. "Pincode vergeten" = opnieuw inloggen en een nieuwe kiezen.
  - Er gaat pas voortgang naar de server als de ouder of verzorger op "Bewaren in mijn account" tikt. (Uitloggen: zie stap 2d.)
  - Het Supabase-programma laadt pas als iemand `#/account` opent. Zonder account gaat er niets naar de server.
  - Melding "Wil je je sterren bewaren?" op het startscherm: na 5 keer oefenen, na "Later" pas weer na 7 dagen (`js/config.js`).
  - Donatieblok met het regenbooglogo van bunq (gebruik is volgens Maarten toegestaan) in het overzicht voor ouders en verzorgers. Groep 1 en 2 hebben een eigen kleur (`--g1`, `--g2`); eerst werden die knoppen wit.
  - Lettermint heeft het account goedgekeurd: inlogcodes komen nu bij iedereen aan.
- **2026-12-30 — Stap 2d: synchroniseren en koppelen**
  - Synchroniseren gebeurt bij het openen, een minuut na een wijziging, als de app naar de achtergrond gaat of weer in beeld komt, en als er weer internet is. Een apparaat haalt alleen op wat veranderd is.
  - Versturen kan alleen op de versie die het apparaat kent; anders eerst ophalen en samenvoegen. Zo overschrijven apparaten elkaar nooit.
  - Bij meer kinderen vraagt de app bij elke start "Wie gaat er rekenen?". Wisselen kan met "Iemand anders?" op het startscherm.
  - Koppelen: code maken in het account, invullen via "Ik heb een koppelcode" (`#/koppelen`). Daar is geen ouderpoort voor nodig, want zonder geldige code gebeurt er niets.
  - "Dit is hetzelfde kind": voortgang van een los kind wordt opgeteld bij een kind uit het account; naam, groep en maatje komen uit het account. Vooraf komt er een kopie onder `rekenjerot-v4-voor-samenvoegen`.
  - Uitloggen (of ontkoppelen op het apparaat zelf) is één knop, zonder keuze: eerst gaat alles naar het account, daarna gaan de kinderen uit het account van het apparaat. Opnieuw inloggen zet ze terug. Lukt het versturen niet (geen internet), dan wordt er niet uitgelogd. Ontkoppel je een apparaat op afstand, dan blijven de kinderen daar wel staan.
- **2026-12-30 — Stap 2e: privacyverklaring**
  - Pagina `#/privacy`, met een verwijzing op de pagina voor ouders, verzorgers en leerkrachten, bij het inloggen en in het account. Naam en contactadres staan in `js/config.js`.
  - Beide databases staan in **Ierland** (eu-west-1). De verwerkersovereenkomsten van Supabase en Lettermint gelden automatisch met hun voorwaarden. GitHub Pages legt IP-adressen van bezoekers vast.
  - Zelf verwijderen is uit fase 3 naar voren gehaald. Kind: op het scherm van het kind in het account. Account: onderaan het overzicht, met de pincode.
  - Van een verwijderd kind bewaart de database alleen de code (tabel `verwijderd`), zodat andere apparaten het ook weghalen. Een apparaat haalt een kind nooit weg alleen omdat het niet in de lijst staat; zo kan een storing geen voortgang wissen.
  - Naam en contactadres in de verklaring zijn door Maarten gekozen (`js/config.js`). Ontbreken ze, dan faalt de test in de productie-repo.
- **2026-12-30 — Fase 2 live, fase 3 geschrapt**
  - Accounts staan live op rekenjerot.nl.
  - Fase 3 vervalt: de app blijft eenvoudig.
- **2026-12-30 — Icoon en delen**
  - Logo: een eigen getekende rottende zombie met zichtbare hersenen, met een + en een × als ogen, met diepte en schaduw zodat hij bij de emoji-maatjes past. Het voorbeeldplaatje van Maarten is alleen als idee gebruikt, niet overgenomen (waarschijnlijk van een stockbureau).
  - Deelknop alleen op de plekken voor volwassenen, zonder bijhouden wie er deelt. Deelt altijd rekenjerot.nl. Eén knop "Delen" die het deelmenu van het apparaat opent; kan dat niet (geen https, of een browser zonder deelmenu), dan kopieert hij de link.
  - Nieuwe rekenspelletjes worden een aparte fase (fase 4).
  - Vormgeving: knoppen en kaarten met een knop staan altijd in het midden, op telefoon én computer. Lijsten (oefeningen, kinderen) blijven links uitgelijnd, want dat leest makkelijker.
