# SiivoOps – Siivousyrityksen päivittäinen vuoronhallinta ja poikkeustilanteiden työnjohto

**SiivoOps** on täysin selaimessa toimiva moderni web-sovellus (SPA) siivousyrityksen aamuvuoron työnjohtajalle. Sovellus on rakennettu demoamaan, miten klo 07:00 alkavan työpäivän äkilliset poikkeustilanteet — kuten työntekijän sairastuminen — voidaan ratkaista minuuteissa läpinäkyvästi ja virheettömästi ilman Excel-taulukoiden aiheuttamaa sekavuutta.

> **Huom:** Kaikki sovelluksessa näkyvät nimet, puhelinnumerot, kohteet ja osoitteet ovat täysin kuvitteellista demodataa.

---

## Ratkaistu ongelma ja arvolupaus

Kun siivooja sairastuu aamulla klo 07:15, työnjohtajan täytyy nopeasti:
1. Nähdä välittömästi, mitkä päivän kohteista jäävät miehittämättä.
2. Löytää sijainen, joka täyttää kovat operatiiviset rajoitteet (ei aikapäällekkäisyyttä, 30 min siirtymäpuskuri eri alueiden välillä, pakollinen auto/yleisavain/erikoispätevyys).
3. Tunnistaa pehmeät riskit (ylityö yli 8 h tai osa-aikaisen 6 h sopimusrajan, aluevaihdos, allergiaosaaminen) ja kirjata päätökset aikaleimattuun tapahtumalokiin vuoronvaihtoa varten.
4. Hallita myös tilanteet, joissa suoraa sijaista ei löydy, eskaloimalla vuoro hallitusti asiakasvahvistukseen tai siirtämällä aikaikkunaa.

---

## Keskeiset arkkitehtuuri- ja UX-valinnat

### Teknologiapino
- **React 19 + TypeScript + Vite** – nopea ja tiukasti tyypitetty SPA-pohja ilman ulkoisia backend-riippuvuuksia.
- **Tailwind CSS v4 + Lucide React** – kevyt, selkeä ja helposti skannattava käyttöliittymä.
- **Tilanhallinta:** `useReducer` + React Context (`src/context/SiivoOpsContext.tsx` & `siivoOpsReducer.ts`) sekä automaattinen `localStorage`-tallennus (`siivoops_demo_state_v1`), kumoa-toiminto (`UNDO_LAST`) ja demotilanteen pikapalautus.
- **Puhdas liiketoimintalogiikka (`src/engine/schedulingEngine.ts`):**
  - Täysin sivuvaikutuksettomat funktiot aikakonfliktien (ml. 30 min siirtymäpuskuri eri alueiden `Espoo`, `Helsinki`, `Vantaa` välillä), pakollisten vaatimusten, päivittäisten työtuntien, ylityön sekä 0–100-pisteytyksen laskentaan.
  - Läpinäkyvä perustelu jokaiselle ehdokkaalle (`summaryLine`, pisteytyserittely `scoreBreakdown`, kovat esteet ja pehmeät varoitukset).

### Kognitiivinen ergonomia ja saavutettavuus (WCAG 2.1 AA)
- **Ei tietoa pelkällä värillä:** Jokaisessa tilassa, KPI-kortissa ja ehdokastasossa on värin rinnalla sekä selkeä suomenkielinen tekstitunniste että ikoni.
- **Näppäimistöystävällisyys:** Kaikki vuoropalkit aikajanalla ovat interaktiivisia `<button>`-elementtejä, modaalit sulkeutuvat `Escape`-näppäimellä, `aria-label` ja `aria-modal`-attribuutit on huomioitu ja focus-renkaat on pidetty näkyvinä.
- **Human-in-the-loop:** Ylityötä aiheuttava sijaiskiinnitys vaatii työnjohtajan erillisen vahvistuksen, ja sijaismoodissa voi simuloida vuoron ajan siirtoa reaaliaikaisesti (`-1 h`, `-30 min`, `+30 min`, `+1 h`).

### Hakemistorakenne
- `src/types/domain.ts` – Tyypit työntekijöille, vuoroille, vaatimuksille, KPI-luvuille, lokimerkinnöille ja suosituksille.
- `src/engine/schedulingEngine.ts` – Puhdas aikataulutus-, konflikti- ja pisteytysmoottori.
- `src/engine/schedulingEngine.test.ts` – Yksikkötestit aikataulutuslogiikalle.
- `src/data/mockData.ts` – Kuvitteellinen 6 työntekijän ja 12 vuoron alkutila.
- `src/context/` – Sovelluksen tilanhallinta (`siivoOpsReducer.ts`, `SiivoOpsContext.tsx`, `useSiivoOps.ts`) sekä reducer-testit.
- `src/components/` – Modulaariset käyttöliittymäkomponentit (`HeaderBar`, `KpiBar`, `TimelineBoard`, `ExceptionsSidebar`, `SubstituteModal`, `ShiftDetailModal`, `AddShiftModal`, `StatusBadges`).

---

## Paikallinen käynnistys ja testaus

### Esivaatimukset
- Node.js (suositus 20+) ja npm

### Asennus ja käynnistys
```bash
npm install
npm run dev
```
Sovellus avautuu oletuksena osoitteeseen `http://localhost:5173/`.

### Testien ajo, linttaus ja tuotantokäännös
```bash
# Yksikkötestit (ajaa Vitestin kertaalleen)
npm test -- --run

# Tai jatkuva watch-tila
npm test

# ESLint-tarkistus
npm run lint

# TypeScript-tyyppitarkistus + Vite-tuotantokäännös
npm run build
```

---

## Mitä on testattu

Automaattiset Vitest-yksikkötestit kattavat yhteensä **15 testitapausta** kahdessa testitiedostossa:
1. **`src/engine/schedulingEngine.test.ts` (11 testiä):**
   - Tuntien ja suomalaisten desimaalilukujen muotoilu (`formatHour`, `formatHoursFi`).
   - Optimaalisen sijaisen löytäminen samalta alueelta ilman ylityötä.
   - Suoran aikapäällekkäisyyden esto kovana esteenä.
   - 30 minuutin siirtymäpuskuri eri alueiden (`Espoo` ↔ `Vantaa`) välillä.
   - Lyhyemmän siirtymän (15 min) salliminen saman alueen sisällä.
   - Pakollisten vaatimusten tarkistus (`Auto`, `Avain`, `Ikkunapesu`).
   - Ylityön merkitseminen varoitukseksi (ei kovaksi esteeksi) ja sijoittaminen ihanteellisten jälkeen.
   - Sairastuneen työntekijän poissulku sijaisehdokkaista.
   - Saman kotialueen ja allergiaosaamisen priorisointi pisteytyksessä.
   - Demotilanteen kolmannen vuoron (`s3`) eskalointitarpeen varmistus.
   - KPI-mittarien (`computeDailyKPIs`) ja työtuntien oikeellisuus poikkeustilanteessa.
2. **`src/context/siivoOpsReducer.test.ts` (4 testiä):**
   - Klo 07:15 demotilanteen laukaisu ja vuorojen siirtyminen kriittisiksi.
   - Sijaisen kiinnitys ylityövaroituksella ja tapahtumalokin kirjaus.
   - Eskalointi asiakasvahvistukseen sekä `Kumoa`-toiminto.
   - Pikavuoron lisäys ja vuoron tilan eteneminen (`Suunniteltu` → `Käynnissä` → `Valmis`).

---

## Rajauksen ulkopuolelle jätetyt asiat (jatkokehitysideat)

Tämä minidemo keskittyy yhden päivän työnjohdon päätöksentekoon selaimessa, joten seuraavat ominaisuudet jätettiin tietoisesti rajauksen ulkopuolelle:
- **Backend, autentikointi ja roolihallinta:** Monikäyttäjäsynkronointi (WebSockets / tietokanta) ja työnjohtajien kirjautuminen.
- **Reaaliaikaiset kartta- ja reittioptimointirajapinnat:** Matka-aikojen laskeminen osoitetasolla (esim. Digitransit / Google Maps API) pelkän kaupunkialuepohjaisen 30 min puskurin sijaan.
- **Työntekijöiden mobiilinäkymä & push-ilmoitukset:** Sijaistarjousten hyväksyntä suoraan siivoojan puhelimesta sekä asiakkaan automaattinen tekstiviestivahvistus eskaloiduista vuoroista.
- **TES- ja palkanlaskentaintegraatio:** Viikoittaisten ja kuukausittaisten ylityötuntien, ilta-/viikonloppulisien sekä laskutuksen vienti taloushallintoon.
