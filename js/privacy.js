/* De privacyverklaring: #/privacy

   Verandert er iets aan wat we bewaren of wie ons helpt? Pas dan deze tekst aan, en de datum.
   Wat hier staat moet kloppen met: js/kind.js (naarRij), supabase/01-basis.sql en supabase/instellingen.md.
   Naam en contactadres staan in js/config.js. */
import { NAAM, CONTACT_MAIL, VERANTWOORDELIJKE } from './config.js';
import { $, esc } from './scherm.js';

export const PRIVACY_DATUM = '30 december 2026';
const buiten = (url, tekst) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${tekst}</a>`;

export function viewPrivacy() {
  const bekend = VERANTWOORDELIJKE && CONTACT_MAIL;
  const mail = `<b>${esc(CONTACT_MAIL)}</b>`;   // geen klikbare link: die zou het echte adres weer verklappen
  $('#app').innerHTML = `<h1>Privacyverklaring</h1>
  <article class="card uitleg privacy">
    <p class="small muted">Laatst aangepast op ${PRIVACY_DATUM}</p>

    <h2>In het kort</h2>
    <ul>
      <li>Je kunt ${esc(NAAM)} gebruiken <b>zonder account</b>. De voortgang blijft dan op het apparaat.</li>
      <li>Alleen een <b>ouder of verzorger</b> kan een account maken. Kinderen hebben geen eigen account of e-mailadres nodig.</li>
      <li>We bewaren zo weinig mogelijk: van een kind geen achternaam, geen geboortedatum en geen school.</li>
      <li>Geen advertenties, geen tracking. We verkopen niets en delen niets voor reclame.</li>
    </ul>

    <div class="voorbeeld kind"><span class="emoji">🧒</span><div><b>Voor kinderen</b><br>De app onthoudt welke sommen je maakt en hoeveel sterren je hebt. Vul alleen je voornaam of een bijnaam in, nooit je achternaam. Heeft je ouder of verzorger een account? Dan worden je sterren daar ook bewaard. Snap je iets niet? Vraag het aan je ouder of verzorger.</div></div>

    <h2>Wie is verantwoordelijk?</h2>
    ${bekend ? `<p>${esc(NAAM)} (rekenjerot.nl) wordt gemaakt door ${esc(VERANTWOORDELIJKE)}. Heb je een vraag over privacy? Mail naar ${mail}.</p>`
      : `<p>${esc(NAAM)} (rekenjerot.nl) wordt gemaakt door een particulier. De naam en een contactadres komen hier nog te staan.</p>`}

    <h2>Zonder account</h2>
    <p>De naam, het maatje, de groep, de rekenmethode en de voortgang staan alleen in de browser van het apparaat. Wij kunnen er niet bij. Wil je alles weghalen? Wis dan in je browser de gegevens van deze website.</p>

    <h2>Met een account</h2>
    <p>Een ouder of verzorger kiest zelf welke kinderen in het account komen. Dan bewaren we:</p>
    <div class="tabel"><table>
      <tr><th>Van wie</th><th>Wat</th><th>Waarvoor</th></tr>
      <tr><td>Ouder of verzorger</td><td>E-mailadres</td><td>Om in te loggen met een code</td></tr>
      <tr><td></td><td>De naam die je zelf invult</td><td>Om te laten zien van wie het account is</td></tr>
      <tr><td></td><td>Pincode, versleuteld</td><td>Om kinderen uit het account te houden</td></tr>
      <tr><td></td><td>Welke apparaten gekoppeld zijn, en sinds wanneer</td><td>Om ze te kunnen ontkoppelen</td></tr>
      <tr><td>Kind</td><td>Voornaam of bijnaam, maatje, groep en rekenmethode</td><td>Om passende sommen te laten zien</td></tr>
      <tr><td></td><td>Voortgang: resultaten per soort som, toetsen, records, sterren en de dagen waarop de app is gebruikt</td><td>Om verder te gaan op elk apparaat</td></tr>
    </table></div>
    <p>We gebruiken deze gegevens alleen om het account te laten werken zoals je dat met ons hebt afgesproken (artikel 6, lid 1b van de privacywet AVG). We sturen geen nieuwsbrieven.</p>

    <h2>Wie helpt ons hierbij?</h2>
    <ul>
      <li><b>Supabase</b> bewaart de accounts en de voortgang en regelt het inloggen. De database staat in Ierland, dus in de Europese Unie. Supabase legt ook technische gegevens vast, zoals je IP-adres, om de dienst veilig te houden.</li>
      <li><b>Lettermint</b>, een Nederlands bedrijf, verstuurt de mail met je inlogcode. Zij bewaren die mail standaard 28 dagen, in de Europese Unie.</li>
      <li><b>GitHub</b> zet de website online. GitHub legt om veiligheidsredenen het IP-adres van elke bezoeker vast, ook zonder account. GitHub krijgt geen namen of voortgang. Meer staat in de ${buiten('https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement', 'privacyverklaring van GitHub')}.</li>
    </ul>
    <p>Supabase en GitHub zijn Amerikaanse bedrijven. Komen er gegevens buiten de Europese Unie terecht, dan gelden daarvoor de standaardcontracten van de Europese Commissie. IP-adressen worden alleen gebruikt voor de beveiliging. Dat is een gerechtvaardigd belang (artikel 6, lid 1f van de AVG).</p>
    <p>De maker van ${esc(NAAM)} kan voor beheer bij de gegevens in de database, maar kijkt daar alleen in als dat nodig is, bijvoorbeeld om een probleem op te lossen of omdat je erom vraagt.</p>

    <h2>Doneren</h2>
    <p>Klik je als ouder of verzorger op een donatieknop, dan ga je naar de website van bunq. Daar gelden de voorwaarden en de privacyverklaring van bunq. Zolang je niet klikt, krijgt bunq niets van ons.</p>

    <h2>Cookies</h2>
    <p>We gebruiken geen cookies. De app bewaart wel gegevens in je browser: de voortgang, je instellingen en of je bent ingelogd. Zonder die gegevens werkt de app niet.</p>

    <h2>Hoe lang bewaren we het?</h2>
    <p>We bewaren het account en de kinderen die erin staan tot je ze verwijdert. Van een verwijderd kind onthouden we alleen een willekeurige code, zonder naam of voortgang, zodat ook je andere apparaten het kind weghalen. Verwijder je je account, dan verdwijnt ook die code.</p>
    <p>Op een apparaat zelf kan nog een oude kopie van de voortgang staan. Die haal je weg door in je browser de gegevens van deze website te wissen.</p>

    <h2>Jouw rechten</h2>
    <p>Je mag je gegevens en die van je kinderen bekijken, verbeteren, laten verwijderen of een kopie ervan krijgen. In je account kun je zelf:</p>
    <ul><li>de naam, het maatje, de groep en de methode van een kind <b>aanpassen</b>;</li><li>een kind <b>verwijderen</b>;</li><li>je hele account <b>verwijderen</b>.</li></ul>
    ${bekend ? `<p>Voor een kopie van je gegevens of een andere vraag stuur je een mail naar ${mail}, vanaf het e-mailadres van je account. Je krijgt binnen een maand antwoord.</p>` : ''}
    <p>Vind je dat we niet goed met je gegevens omgaan? Je kunt een klacht indienen bij de ${buiten('https://www.autoriteitpersoonsgegevens.nl', 'Autoriteit Persoonsgegevens')}.</p>

    <h2>Veranderingen</h2>
    <p>Verandert er iets aan wat we bewaren, dan passen we deze pagina aan. Bij een belangrijke verandering krijg je vooraf een mail als je een account hebt.</p>
  </article>`;
}
