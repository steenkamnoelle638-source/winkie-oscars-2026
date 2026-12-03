# Winkie Oscars 2026

’n Vriendegroep se Oscar-stemwebwerf in Afrikaans, gebaseer op die bestaande Vriende Oscar Rewards-webwerf. Die toepassing is gewone HTML, CSS en JavaScript met ’n SQLite-databasis. Daar is geen TypeScript- of Docker-stappe nie.

## Maak oop in VS Code

1. Installeer Node.js **22.5 of nuwer**.
2. Clone hierdie repository en open die projekvouer.
3. Open ’n terminal in die projekvouer en voer uit:

```sh
npm install
npm start
```

4. Gaan na <http://localhost:3000>.

Vir outomatiese herlaai tydens ontwikkeling, gebruik `npm run dev`.

## Stem en resultate

- Sewe deelnemers kan stem; ’n kieser se eie naam word uit elke vraag se kandidate gehaal.
- Daar is 40 vrae oor agt toekennings: The MVP Award, The Skill Issue Award, The Comedy Award, The Rage Machine Award, The Big Brain Award, The Unhinged Award, The NPC Award en The Friendly Fire Award.
- Die vrae verskyn in ’n gerandomiseerde volgorde per kieser. Die volgorde bly dieselfde vir daardie kieser sodat gestoorde antwoorde aan die regte vrae gekoppel bly.
- Die resultateblad wys al agt toekennings met ’n ikoon, kategorie-etiket en kort verduideliking. Klik ’n toekenning om sy vyf vrae terug te kyk; die paneel vervaag daarna na die top-drie-podium. Klik die podium om die kaart te minimaliseer en outomaties na die volgende ongeopenbaarde kategorie te gaan.
- Die algehele wenners bly ’n aparte onthulling. Die rooi teatergordyne het ’n gelaagde, gedrapeerde valance; wanneer die onthulling begin, trek die panele oop en bly met tiebacks aan die kante.
- Die rankingblad wys die tellings per vraag.

## Gedeelde SQL-databasis

GitHub Pages huisves die frontend, maar nie 'n Node/SQLite-bediener nie. Die webblad gebruik nou een sentrale Express API en SQLite-databasis vir al sewe deelnemers se stemme.

- Elke stem word in die `votes`-tabel gestoor.
- Die unieke sleutel `(voter_id, question_id)` verseker een aktiewe stem per kieser per vraag.
- As iemand sy/haar keuse verander, word die bestaande rekord opgedateer.
- Die kategorie-podiums, per-vraag-ranglys en algehele podium word uit dieselfde `votes`-tabel bereken.
- Die frontend val nie meer terug na plaaslike stemberging op GitHub Pages nie. As die gedeelde API nie gekoppel is nie, wys dit 'n waarskuwing en stemme word nie aanvaar nie.

### Hosting op Render

Die `render.yaml`-Blueprint skep die Node API en 'n 1 GB persistent disk by `/var/data/awards.sqlite`. Render se persistent disks is slegs beskikbaar vir betaalde webdiensplanne. 'n SQLite-lêer op 'n gewone ephemeral/free filesystem kan tydens herstarts of deploys verlore raak.

1. Koppel die repository aan Render en kies **New + → Blueprint**.
2. Kies hierdie repository en die `main`-branch; Render lees `render.yaml`.
3. Stel die `ADMIN_PASSWORD` geheim wanneer Render daarvoor vra.
4. Wag totdat die diens se `/api/health`-adres `{"status":"ok","stack":"express-sqlite","database":"connected"}` teruggee.
5. Kopieer die Render-diens se URL en plaas dit in `public/config.js`, byvoorbeeld: `window.WINKIE_API_URL = "https://jou-diens.onrender.com";`.
6. Commit en push die veranderde `public/config.js`. GitHub Pages gebruik dan die gedeelde API.

Die databasis lê op die Render persistent disk; moenie die diens se databasislêer in Git commit nie.

**Bestaande stemme:** stemme wat voor die koppeling in verskillende blaaiers se `localStorage` gestoor is, word nie vanself saamgevoeg nie. Dit is afsonderlike data op elke toestel. Nadat die sentrale API live is, moet die groep weer stem, of die ou plaaslike stemme moet doelbewus per toestel ingevoer word.

## Omgewingsveranderlikes

- `PORT` — webbedienerpoort; verstek `3000`.
- `SQLITE_PATH` — opsionele plek vir SQLite-lêer; verstek `data/awards.sqlite`.
- `ADMIN_PASSWORD` — admin-wagwoord; demo-verstek `oscar2026`. Stel ’n eie waarde voor gebruik deur ander mense.

## Projeklêers

- `server.js` — JavaScript-bediener, API, SQLite-inisialisering en saadlys.
- `public/index.html` — plaaslike HTML-dokument.
- `index.html` — GitHub Pages root entrypoint.
- `public/styles.css` — responsiewe donker-en-goud ontwerp.
- `public/app.js` — bladsyvloei, stemme, resultate en ranglys.
- `public/awards-data.js` — gedeelde bron vir die agt kategorieë en 40 vrae.
- `data/schema.sql` — SQLite-tabelles.
- `public/images/` — plaaslike WebP-portrette; die twee tydelike deelnemers wys voorlopige avatarbeelde.

Die werklike databasis (`data/awards.sqlite`) word outomaties geskep wanneer die bediener begin en word nie in Git gestoor nie. Ou vrae met ID’s `q1`–`q6` word met die nuwe stemstel vervang omdat daardie ou stemme nie na die nuwe vrae oorgedra kan word nie.
