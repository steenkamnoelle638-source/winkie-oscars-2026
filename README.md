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

## Gedeelde gratis databasis: Cloudflare Workers + D1

GitHub Pages huisves die webblad. Die stemme word deur 'n Cloudflare Worker na een sentrale D1 (SQLite) databasis gestuur. Dit beteken al sewe deelnemers se stemme tel saam, ongeag die toestel of blaaier.

- Een aktiewe stem per kieser per vraag; 'n veranderde keuse werk die bestaande rekord by.
- Kategorie-podiums, per-vraag-rankings en die algehele podium word uit dieselfde `votes`-tabel bereken.
- Die frontend gebruik nie meer 'n plaaslike stemdatabasis as terugval op GitHub Pages nie.
- Die Worker se D1-databasis word outomaties met die sewe deelnemers en huidige vrae gevul wanneer dit die eerste keer gebruik word.

### Gratis Cloudflare-opstelling

Cloudflare se huidige gratis vlak sluit 100 000 Worker-versoeke per dag, 5 miljoen D1-rye gelees per dag, 100 000 rye geskryf per dag en 5 GB totale D1-berging in. D1 het ook 'n 500 MB maksimum per databasis op die gratis vlak. As 'n daaglikse limiet bereik word, word verdere betrokke navrae geblokkeer totdat die limiet reset; bestaande data word nie uitgevee nie.

1. Skep 'n gratis rekening by https://dash.cloudflare.com/.
2. Maak CMD of die VS Code Terminal oop en gaan na die projek se hoofgids (die gids waar `package.json` en `wrangler.toml` is).
3. Meld Wrangler aan:
   ```cmd
   npx wrangler login
   ```
   'n Browser-venster sal oopmaak; keur toegang goed.
4. Skep die gratis D1-databasis:
   ```cmd
   npx wrangler d1 create winkie-oscars-2026
   ```
5. Cloudflare wys 'n `database_id`. Maak `wrangler.toml` oop en vervang `VUL-DIE-D1-DATABASE-ID-HIER-IN` met daardie ID. Stoor die lêer.
6. Skep die tabelle in die afgeleë databasis:
   ```cmd
   npx wrangler d1 migrations apply winkie-oscars-2026 --remote
   ```
7. Stel die admin-wagwoord as 'n geheime waarde (moenie dit in GitHub of in `config.js` plaas nie):
   ```cmd
   npx wrangler secret put ADMIN_PASSWORD
   ```
   Tik 'n nuwe wagwoord wanneer Wrangler vra.
8. Publiseer die API:
   ```cmd
   npx wrangler deploy
   ```
9. Wrangler wys 'n Worker URL, byvoorbeeld `https://winkie-oscars-2026-api.<jou-rekening>.workers.dev`. Toets dit deur `/api/health` aan die einde te voeg. Die antwoord moet `{"status":"ok","stack":"cloudflare-workers-d1","database":"connected"}` wees.
10. Maak `public/config.js` oop en stel die presiese Worker URL in:
    ```js
    window.WINKIE_API_URL = "https://JOU-WORKER-URL.workers.dev";
    ```
11. Commit en push die verandering na GitHub. GitHub Pages sal nou die gedeelde databasis gebruik.

### Belangrik oor bestaande stemme

Die ou stemme wat voor hierdie koppeling op verskillende toestelle se `localStorage` gestoor is, word nie outomaties saamgevoeg nie. Dit is aparte plaaslike kopieë. Besluit dus voor die nuwe stelsel begin of julle weer wil stem, of dat ons elke toestel se ou stemme afsonderlik moet invoer. Moenie ou stemme blindelings invoer nie, want dit kan dubbeld tel.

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
