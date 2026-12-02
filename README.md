# NEXUS POCKET

Een premium, volledig lokale nieuws-PWA voor iPhone (Safari). Volgt zes interesses:
🚀 Space & Aerospace · 💡 Technology · 🌍 World Intelligence · 🎨 Wargaming & Miniature Painting · 🎮 Gaming · 🔬 Special Discoveries.

- **Volledig client-side**: React + TypeScript + Vite + Tailwind, IndexedDB via Dexie, service worker, Cache API.
- **Geen** account, analytics, tracking, cloud-database, verplichte API-sleutels of externe AI.
- **Schermen**: Briefing (dagelijkse briefing), Ontdek (nieuwsfeed), Onderwerpen (interesse-tracker), Bewaard (favorieten + geschiedenis), Ask NEXUS (lokaal zoeken), Instellingen.

---

## 1. Ontwikkelomgeving controleren (Windows)

Open **PowerShell** of **Opdrachtprompt** en typ:

```
node -v
npm -v
```

Zie je versienummers (Node 18 of hoger)? Dan ben je klaar. Zo niet, installeer Node.js LTS via <https://nodejs.org> of met:

```
winget install OpenJS.NodeJS.LTS
```

Open daarna een **nieuw** venster en controleer opnieuw.

## 2. Snelstart

**Makkelijkst:** dubbelklik op `start.bat`. Het script controleert Node/npm, installeert eenmalig de afhankelijkheden en start de ontwikkelserver.

Of handmatig in de projectmap:

```
npm install
npm run dev
```

Open <http://localhost:5173>. Tijdens ontwikkeling is de **lokale feed-relay** actief (`/api/feed`), zodat ook bronnen die CORS blokkeren werken.

Overige commando's:

| Commando | Doel |
|---|---|
| `npm run build` | Productiebuild naar `dist/` (incl. service worker met precache-lijst) |
| `npm run serve:https` | Serveert `dist/` via HTTPS op je netwerk, met relay (voor iPhone) |
| `npm test` | Unit-tests (parser, categorieherkenning, duplicaten, samenvatter) |
| `npm run icons` | Iconen opnieuw genereren uit `public/icons/icon.svg` (vereist Playwright) |

## 3. Op je iPhone via HTTPS

> **Waarom HTTPS?** Service workers (offline), installatie als app en een "veilige context" werken alleen via HTTPS (of op `localhost` van het apparaat zelf). `http://192.168.x.x:5173` vanaf je iPhone opent de app wel, maar **zonder offline-ondersteuning en betrouwbare installatie**.

### Optie A: vanaf je eigen pc (gratis, volledig lokaal) ✅ aanbevolen

Hiermee werkt óók de lokale relay, waardoor de meeste bronnen bereikbaar zijn.

1. **mkcert installeren** (maakt een lokaal vertrouwd certificaat):
   ```
   winget install FiloSottile.mkcert
   ```
2. **Certificaat maken**: rechtsklik op `make-cert.ps1` → *Uitvoeren met PowerShell*.
   Of: `powershell -ExecutionPolicy Bypass -File make-cert.ps1`.
   Dit maakt `certs/cert.pem`, `certs/key.pem` en kopieert `certs/rootCA.pem`.
3. **Starten**: dubbelklik op `start-https.bat`. Dit bouwt de app en toont adressen zoals `https://192.168.1.23:5443`.
   Staat Windows Firewall erom te vragen: kies **Toestaan** voor *Particuliere netwerken*.
4. **Rootcertificaat op iPhone installeren** (eenmalig). iPhone en pc moeten op hetzelfde wifi-netwerk zitten.
   - Open in Safari `http://<ip-van-je-pc>:8080` → *Download het certificaat* → **Sta toe**.
   - **Instellingen → Profiel gedownload → Installeer**.
   - **Instellingen → Algemeen → Info → Certificaatvertrouwensinstellingen** → zet het *mkcert*-certificaat **aan**.
5. Open `https://<ip-van-je-pc>:5443` in **Safari**.
6. Tik op **Deel** (vierkant met pijl) → **Zet op beginscherm** → **Voeg toe**.
7. Open NEXUS via het nieuwe icoon. De app draait nu standalone (schermvullend).

**Goed om te weten**
- Je opgeslagen gegevens horen bij het exacte adres (IP + poort). Geef je pc een **vast IP-adres** in je router (DHCP-reservering), anders begint de app na een IP-wissel met een lege database. Met *Exporteer/Importeer* kun je verhuizen.
- Is de pc uit of ben je buitenshuis, dan opent de app gewoon uit de cache. Je leest dan opgeslagen artikelen. Bronnen die direct (met CORS) werken blijven bijwerken; bronnen die de relay nodig hebben wachten tot je weer thuis bent.

### Optie B: gratis statische hosting (optioneel)

Wil je de app overal kunnen bijwerken zonder je pc? Upload de inhoud van `dist/` naar een gratis HTTPS-host zoals GitHub Pages, Cloudflare Pages of Netlify. Dit is **niet verplicht**: er staan alleen statische bestanden, geen gegevens. Al je data blijft in Safari op je iPhone.
- `base: './'` en hash-routing zorgen dat de app ook in een submap werkt (bv. `jouwnaam.github.io/nexus/`).
- Zonder relay werken alleen bronnen die CORS toestaan. Optioneel kun je zelf een gratis Cloudflare Worker als proxy draaien: zie `tools/cloudflare-worker.js`. Vul het adres in bij **Instellingen → Ophaalroutes** met `{url}` als plaatshouder.

## 4. RSS-bronnen en CORS: eerlijk verhaal

Een web-app mag een andere website alleen uitlezen als die site dat toestaat met de header `Access-Control-Allow-Origin` (CORS). Veel nieuwssites doen dat **niet**. NEXUS probeert per bron:

1. **direct** vanuit Safari,
2. **lokale relay** (alleen als de app vanaf je pc wordt geserveerd),
3. **eigen proxy** (alleen als je die zelf instelt).

Er is **geen verplichte externe proxy**. In **Instellingen → Bronnen → Test alle** zie je per bron of hij *bereikbaar (direct/relay/proxy)*, *geblokkeerd (CORS)* of *fout* is, met tijdstip, aantal nieuwe artikelen en foutmelding. De status wordt gemeten in jouw browser, op jouw adres. Alleen zo is een test betrouwbaar.

Je voegt eigen feeds toe via **Instellingen → Eigen RSS-feed toevoegen**. De feed wordt eerst getest.

**Engine-details**
- RSS 2.0, RSS 1.0 (RDF) en Atom, inclusief `content:encoded`, `media:content/thumbnail`, enclosures en `dc:date`. Kleine XML-fouten worden gerepareerd.
- Publicatiedatums worden gebruikt; ontbreekt die, dan geldt de ophaaltijd (nooit in de toekomst).
- **Alleen nieuwe artikelen**: id = hash van de canonieke URL (zonder `utm_` e.d.); bestaande ids worden overgeslagen. Via de relay gebruikt NEXUS ook ETag/If-Modified-Since.
- **Duplicaten**: hetzelfde nieuws van verschillende bronnen wordt herkend via een titel-vingerafdruk + Jaccard-gelijkenis en verborgen in feeds.
- Originele links en afbeeldingen worden bewaard. Afbeeldingen worden door de service worker in de Cache API bewaard en zijn daardoor offline zichtbaar.
- **Categorieherkenning**: de bron bepaalt de standaardcategorie. Op basis van trefwoorden verplaatst NEXUS een artikel alleen als het duidelijk beter elders past (bv. een Warhammer-artikel in een techfeed).

## 5. Updategedrag

- Bij openen: controleert de laatste update en haalt nieuwe artikelen op (als die meer dan 5 minuten oud is).
- Bij terugkeren naar de app, bij herstel van de internetverbinding, en periodiek (instelbaar 15 min tot 4 uur) **zolang de app op de voorgrond staat**.
- Handmatig: de vernieuwknop rechtsboven of in Instellingen.
- **iOS beperkt web-apps op de achtergrond.** Er zijn géén gegarandeerde achtergrond-updates (bv. elke twee uur met de app gesloten), en NEXUS doet ook niet alsof.

## 6. Samenvattingen

Elk artikel krijgt een Nederlandse structuur: **Introductie · Wat is er gebeurd? · Waarom is het belangrijk? · Wat kunnen we verwachten?**, met een duidelijk label:

| Label | Betekenis |
|---|---|
| Volledige artikelinformatie | De feed levert de volledige tekst (`content:encoded`/Atom-content) |
| Alleen RSS-beschrijving | Alleen de korte teaser is beschikbaar |
| Eenvoudige tekstextractie | Tekst lokaal uit de originele webpagina gehaald (knop "Haal originele tekst op") |
| AI-gegenereerde samenvatting | Alleen als jij zelf een AI-provider koppelt |

De lokale samenvatter is **extractief**: elke zin komt letterlijk uit de bron. Ontbreekt informatie, dan staat er *"De beschikbare brontekst bevat hierover geen informatie."* De lokale samenvatter **vertaalt niet**: bij Engelstalige bronnen blijven de zinnen Engels (dat staat er dan ook bij). Nederlandstalige bronnen (NOS, Tweakers, Scientias) geven Nederlandse samenvattingen.

**Uitbreidbaar**: `src/summary/types.ts` definieert `SummaryProvider`. Er zit een optionele OpenAI-compatibele provider in (`src/summary/api.ts`), bijvoorbeeld voor een lokaal model op je pc (Ollama/LM Studio achter HTTPS). Toekomstige on-device-modellen (WebGPU) registreer je in `src/summary/index.ts`.

## 7. Opslag, back-up en privacy

- IndexedDB-tabellen: `articles`, `sources`, `categories`, `topics`, `briefings`, `history`, `settings`. Afbeeldingen staan in de Cache API.
- **Exporteren**: JSON-back-up via het iOS-deelvenster, bijvoorbeeld naar *Bestanden/iCloud Drive*. **Importeren**: samenvoegen of vervangen. Een eventuele API-sleutel gaat nooit mee in een back-up.
- Bewaartermijn instelbaar (7 tot 365 dagen); favorieten worden nooit automatisch verwijderd.
- NEXUS vraagt de browser om blijvende opslag. Safari kan gegevens van sites die je weken niet gebruikt opruimen; als beginscherm-app is dat veel minder waarschijnlijk. Maak toch af en toe een back-up.
- Geen analytics, tracking of accounts. `referrer` staat op `no-referrer`.

## 8. Wat wel en niet kan op iOS (Safari-PWA)

| ✅ Werkt | ⚠️ Beperkt / niet |
|---|---|
| Installeren via *Zet op beginscherm* | Geen installatieprompt; alleen via het deelmenu |
| Standalone-weergave, safe-area, vaste navigatie | Geen gegarandeerde achtergrond-updates/sync |
| Offline app + opgeslagen artikelen en afbeeldingen | Opslag kan door iOS worden opgeruimd bij langdurig niet-gebruik |
| IndexedDB, Cache API, service worker (via HTTPS) | Veel nieuwssites blokkeren CORS (relay/proxy nodig) |
| Delen via deelvenster, donker/licht volgens systeem | |

## 9. Testen op iPhone (checklist)

1. Open via HTTPS in Safari: **Instellingen → App & installatie** toont *Beveiligde verbinding ✓*.
2. Zet op beginscherm en open via het icoon: *Weergave: Geïnstalleerd (standalone) ✓*.
3. **Instellingen → Bronnen → Test alle**: controleer welke bronnen bereikbaar zijn; schakel geblokkeerde bronnen eventueel uit.
4. Open een artikel en controleer het samenvattingslabel. Probeer *Haal originele tekst op*.
5. Zet een artikel in favorieten en voeg een onderwerp toe.
6. Zet de **vliegtuigmodus** aan en open de app opnieuw: briefing, artikelen en afbeeldingen blijven beschikbaar; de statusbalk toont *Offline*.
7. Exporteer een back-up naar Bestanden.

## 10. Projectstructuur

```
src/
  db/          Dexie-schema, typen, categorieën, standaardbronnen, instellingen
  feeds/       parser (RSS/Atom), fetcher (direct/relay/proxy), engine, categorieherkenning, briefing, planner
  summary/     provider-interface, lokale extractieve samenvatter, tekstextractie, optionele AI-API
  lib/         tekstverwerking, zoeken (Ask NEXUS), back-up, PWA-hulpen, opmaak
  components/  kaarten, artikeldetail, navigatie, UI-bouwstenen
  screens/     Home, Discover, Topics, Saved, Ask, Settings
public/        manifest, service worker, iconen
server/        lokale relay + HTTPS-server (alleen op je eigen pc)
tools/         optionele Cloudflare Worker-proxy
tests/         unit-tests
```

## Probleemoplossing

- **"Geblokkeerd (CORS)" bij veel bronnen**: normaal bij statische hosting. Serveer vanaf je pc (Optie A) of stel een eigen proxy in.
- **Safari zegt "Verbinding is niet privé"**: het rootcertificaat is niet (volledig) vertrouwd; herhaal stap 4 van Optie A.
- **iPhone kan de pc niet bereiken**: hetzelfde wifi-netwerk? Firewall voor poort 5443/8080 toegestaan? Netwerkprofiel op *Particulier*?
- **Nieuwe versie verschijnt niet**: sluit de app volledig en open opnieuw; de service worker werkt zichzelf bij.
