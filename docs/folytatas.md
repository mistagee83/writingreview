# WritingReview – folytatás másik gépen

*Állapot: 2026-11-24. A **prod** a `mrashub` projektben fut (`https://review.mrandrewshub.com`, codebase `wr`), a
legutóbbi kiadás a **`v2.2.1`** (`3446fee`, 2026-11-23, GitHub Actions, a tulajdonos szerint lement); a `main` ezzel azonos.
A **pilot** a `pilot` ágon, a `writingreview-41e59` projektben, változatlanul. A régi `writerev2` prod üres, a hub 5.
fázisában áll le. Ez a jegyzet azt írja le, hol tart a projekt, hogyan lehet másik gépen
folytatni, és mi a következő lépés. (Az 1–5. pont régebbi részei a `writerev2`-es időkből valók; ahol ellentmondanak,
a fenti 0000–00. pont az érvényes.) A program működéséről a
[`mukodesi-leiras.md`](mukodesi-leiras.md) szól (a 13. fejezet a kétnyelvűségről).*

## Feladat-mappák (2026-12-03) – kész, commitolva és feltöltve (`6be3957`); a hub része ÉLESBEN; a WR kiadása: `v2.6.0` (2026-12-03)

A Feladatok lapon a tanár mappákat hoz létre („📁 Új mappa”), átnevezi és törli őket; a feladatot a kártyáján lévő
mappaválasztóval vagy áthúzással teszi mappába, és az űrlapon is választhat mappát (új feladat az épp nyitott mappába
kerül). A mappasáv szűr: Összes / mappák / Mappán kívül, darabszámmal; a választott nézetet a böngésző megjegyzi.
Adat: új `mappak/{id}` gyűjtemény (`tanar_id`, `nev` 1–60, `letrehozva`) és a feladat `mappa_id` mezője
(string vagy null); mappatörléskor a feladatok megmaradnak, mappán kívülre kerülnek. Részletek: `adatmodell.md`.
Csak a `main`-en (új funkció, a pilotra nem kerül).

**Kiadás sorrendje:** (1) a hub repójában (`D:/dev/Edtechhub`, ugyanezek a módosítások: `firestore.rules`,
`functions/user-data.js` – a fióktörlés és az adatexport a `mappak`-at is kezeli –, teszt és spec) a szabályok
telepítése (`firestore:rules`) és a hub functions; (2) utána a WR hosting. Fordítva a mappa létrehozása
jogosultsághibát ad (a meglévő funkciók nem romlanak el: szerkesztéskor a `mappa_id` csak változáskor íródik).
**Az (1) lépés kész (2026-12-03):** a hub `78114f2` szabályai (`firestore:rules`) és a `functions:hub` élesben (a hub 139 tesztje zöld). (2) WR-kiadás: `v2.6.0` (GitHub Actions, hosting + functions:wr).
Tesztek: `rules` (emulátorral, 81/81, 2 új), `i18n`, a hubban `user-data` (10/10). Helyi, Firebase-helyettesítős
próbaoldalon asztali és telefonos méretben, magyarul és angolul ellenőrizve; élő adatbázissal még nem.

 2026-11-26 óta ÉLESBEN, `v2.4.0`)

A kétszintű angol érettségi írásfeladatai (2005–2026) közös, Hub passos tárba kerülnek; a tanár egy kattintással
feladatot készít belőlük, négy érettségi sablonnal. A kinyerés formátuma és a lépések:
[`erettsegi-feladattar-terv.md`](erettsegi-feladattar-terv.md).

**Kinyerés: kész (2026-11-25).** 91 lap, 176 feladat + 6 kimaradt képes feladat, és a négy sablon:
`functions/feladattar/erettsegi/`. Újragenerálás: `node scripts/erettsegi/kinyer.mjs` (kell a forrásmappa és a
`pdftotext`); ellenőrzés: `node scripts/feladattar-ellenorzes.mjs`, teszt: `node --test tests/feladattar.test.mjs`.
Jelentés, kétes esetek: [`erettsegi-kinyeres-jelentes.md`](erettsegi-kinyeres-jelentes.md). A Codex független
ellenőrzése után javítva (forrás, fajta, cím, sablonok; a jelentés 7. pontja). Döntések 2026-11-25: a sablonok
sávleírásait a tulajdonos jóváhagyta; a `message`/`reply` feladatok `tipus`-a `levél` marad; a 2018. okt. közép 2. bent marad.
**A tár felülete és függvényei: kész (2026-11-26, terv 8. 3.)**. A jogi kérdéseket (terv 7.) a tulajdonos 2026-11-25-ig
tisztázta; a tár 2026-11-26 óta **be van kapcsolva és élesben fut** (`ERETTSEGI_TAR=igen` a `functions/.env.prod`-ban,
`erettsegi_tar: true` a `config/prod.json`-ban; a kettőt mindig együtt kell állítani). Az ikon a 🎓 emoji (a tulajdonos döntése 2026-11-26: a saját rajz kilógott a menü emojijai közül).
Részletek: a terv 8. fejezetének „A 3. lépés megvalósítása” része. **A nyitóoldal Matura-szakasza (`#matura`): kész (2026-11-26, terv 8. 4.)**, ugyanazzal a kapcsolóval, élesben.
Következő lépés: a Matura oldali link (terv 8. 5., a Matura tárolójában): `https://review.mrandrewshub.com/#matura`.

**Emulátoros tesztek Windowson:** ha a felhasználói mappa nevében szóköz van, a Firestore-emulátor (Java) nem indul
(„Unable to establish loopback connection”). Megoldás: `JAVA_TOOL_OPTIONS=-Djdk.net.unixdomain.tmpdir=<szóköz nélküli mappa>`.

## 0000. Egy hub-fiók: egy kattintás a hubról (2026-11-20) – **élesítve** (hosting, `3953086`), valódi fiókkal még nincs kipróbálva

- A hub „Open app” gombja `https://review.mrandrewshub.com/#sso=<kód>`-dal nyit; a nyitóoldal (`public/index.html` első szkriptje) a `belepes.html`-re küldi, ott a hub `redeemSsoCode` functionje custom tokenre cseréli (claims nélkül, a `szerep` claim marad) → `signInWithCustomToken` → a szokásos belépés utáni út (`belepesUtan`).
- ~~A „Fiók létrehozása” gomb a hub regisztrációjára visz `return`-nel.~~ 2026-11-30 óta a regisztráció is a WR-ben megy: a hub közös belépő-modálja (`public/js/hub/auth-modal.js` + `consent-texts.js`, a `hub-masolat.mjs` másolja; bekötés: `public/js/belepo-modal.js`) váltotta fel a kétnyelvű belépőpanelt; a hozzájárulás-kapu a `belepes.html`-en és a `guard.js`-ben is fut. Élesítés: hosting (a hub `acceptConsent`/`declineConsent` callable-jeinek és a `settings/legal`-nak élesben kell lennie).
- `public/js/hub/sso.js` = a hub `shared/sso.js` másolata (`node scripts/hub-masolat.mjs` most ezt is másolja); `firebase-config.js` exportálja a `signInWithCustomToken`-t.
- **Javítás (2026-11-20, a tulajdonos végigpróbálása után):** a hub „Open app” a WR-ben a nyitóoldalon ragadt, mert a `/` (gyökér) nem illett a `**/*.html` no-cache szabályra, és a Firebase Hosting `max-age=3600`-at adott – a böngésző a deploy előtti, továbbküldés nélküli nyitóoldalt használta. A `firebase.json`-ban a `/` is no-cache (regressziós teszt: `tests/pwa.test.mjs`). A hub naplója szerint a WR-nek kiadott kódokat a WR addig egyszer sem váltotta be.
- **Nyelv (2026-11-20, a tulajdonos döntése):** a prod angolul nyit magyar böngészőben is (a böngésző nyelvét nem nézzük, `i18n.js`); a pilot alapnyelve marad a magyar; a nyelvválasztó megmarad.
- Ellenőrizve: `npm test` (emulátor) 631 zöld, `node scripts/build.mjs` (a `js/hub/sso.*.js` hashelve). Böngészőben és élesben még nincs kipróbálva. Deploy: `node scripts/deploy.mjs prod --yes --only hosting` (csak kérésre).

## 000. Költözés a mrashub-projektbe (hub 4d, 2026-11-17) – **kész, élesben** (a `v2.1.0` óta; CI a mrashub-ba deployol)

A `main` (prod) a közös `mrashub` projektbe költözik (Mr. Andrew's EdTech Hub): a kvóta és a saját Stripe/számlázz.hu
helyett a hub kreditjei és Hub passa, codebase `wr`, hosting site `mrashub-review`. A szabályokat a hub repója telepíti.
Részletek, teendők sorrendben (Auth, titok, első admin, CI): [`mrashub-koltozes.md`](mrashub-koltozes.md).
A `pilot` ág és projekt változatlan. A régi `writerev2` prod érintetlen, a hub 5. fázisában áll le.

## 00. Prod-átalakítás (2026-11-12) – terv kész, kód még nem változott

A prod nyelvtanári, diákfiók nélküli változatra alakul át: 24 órás feladatlink + becenév, kézírás és kifejtős mód nélkül.
Az MI-t a tanár indítja, és van beillesztés-tiltás. A pilot saját `pilot` ágra kerül, és változatlan marad. A terv és a
lépések: [`prod-atalakitas-terv.md`](prod-atalakitas-terv.md).

**1. lépés (ágak szétválasztása): kész (2026-11-12, `c4f95e3`).** A `deploy.mjs` ágat ellenőriz (pilot: `pilot`, prod: `main`),
a CI mindkét ágon fut, és a `CLAUDE.md` szabálya átíródott. A `pilot` ág ebből a commitból indult, és a GitHubon is megvan.
Pilot-deploy innentől: `git switch pilot`, majd `node scripts/deploy.mjs pilot --only ...`. Nem kellett deployolni.
**2a (a kifejtős mód kivezetése a `main`-ről): kész (`f05a6bc`)** (részletek: a terv 7. pont). Az emulátoros
tesztek (`rules`, `storage`, `functions`, `*-adatbazis`) helyben nem futottak (Java 26 van a gépen, 21 kell): a CI futtatja.
**2b (a fotós beadás és az átírás kivezetése a `main`-ről): kész** (részletek: a terv 7. pont).
Az emulátoros tesztek itt sem futottak helyben.
**2c-1 (osztályok, fejlődés-követés, diákoldalak): kész** (részletek: a terv 7. pont). Az emulátoros
tesztek (`rules`, `functions`) átírva, helyben nem futottak. **2c-2 (a diák szerep a belépésből és a jogosultságból): kész.** Az emulátoros tesztek itt sem
futottak helyben. Ezzel a 2. lépés (kivezetés) teljes.
**3. lépés (feladatlink és megosztási oldal): kész.** A megosztási panel és a kivetítés helyi próbaoldalon
ellenőrizve (élő bejelentkezéssel nem: a pilot a régi függvényeken fut). A QR-kód telefonos beolvasása még nincs kipróbálva.
**4. lépés (diákoldal: `iras.html`): kész.** Az automatikus AI-trigger kikerült (a tanár indítja az
értékelést). Helyi, Firebase-helyettesítős előnézetben ellenőrizve; élő függvényekkel nem (a pilot a régi kódon fut).
**5. lépés (csalásellenőrzés): kész.** A beillesztés tiltott, új jelzések (kísérlet, nagy betoldás,
írási idő, időrend), tanári helyesírás-kapcsoló. **6. lépés (értékelés indítása több beadásra): kész (commitolva, nincs deployolva).** Sorba állítás + háttér-feldolgozó (legfeljebb 5
egyszerre). **7. lépés (a diák visszajelzés-oldala): kész (commitolva, nincs deployolva).** `visszajelzes.html?d=…` +
`diakVisszajelzes` (csak a jóváhagyott tanári visszajelzés), jóváhagyáskor legalább 7 nap a diáklinkből, napi
takarítás (`takaritas`: 12 hónapos megőrzés, a lejárt linkek becenév-foglalásai). **8a (csomagok): kész (commitolva, nincs deployolva).** A Profi = az Alap mindene + nagyobb keret, a fejlődés-követés
kikerült. **Új (2026-11-12): 8b – csoportok és becenév alapú fejlődés-követés** (terv: `prod-atalakitas-terv.md` 7./8b).
**8b/1 (csoportok, link → csoport): kész (commitolva, nincs deployolva).** **8b/2 (párosítás becenév szerint,
összevonás, leválasztás, `csoport.html`): kész (nincs deployolva).** **8b/3 (fejlődés-nézet, Profi): kész (nincs
deployolva).** Ezzel a 8b teljes. **8c (nyitóoldal az új folyamattal): kész (nincs deployolva).** **8d (takarítás:
kifejtős CSS, AI-használat típusai, működési leírás újraírva, jogi piszkozatok igazítva): kész.** **8e (App Check): a kód
kész, kikapcsolva** – kulcs és kapcsoló nélkül semmit nem változtat. **8f (kiadás): KIMENT, a prod a `v2.0.0`-n fut
(2026-11-13, `573cfa4`, GitHub Actions „Prod deploy” sikeres).** Hátra: élő végigpróbálás a prodon (lásd 8f/6), utána az
App Check bekapcsolása (8e).
**Élő végigpróbálás a prodon (2026-11-13, a tulajdonos): sikeres** (tanár → feladat → link → beadás → értékelés →
jóváhagyás → diáklink). A `takaritas` ütemezett feladata a Cloud Schedulerben létrejött, engedélyezve. Hátra: az App
Check (8e).
**Diák nyugtája (2026-11-13, `7326f90`, KIADVA a `v2.0.1`-gyel, élőben kipróbálva: működik):** az élő próbán kiderült, hogy a
beadás utáni nyugtán a diák linkje csak másolható/QR volt. Most kattintható („Visszajelzés megnyitása”), és ha a diák
ugyanazon az eszközön visszajön a feladatlinkre, a nyugta megkérdezi a `diakVisszajelzes`-t: jóváhagyás után ott is
megjelenik a visszajelzés (közös nézet: `public/js/visszajelzes-nezet.js`; „Frissítés” gomb, folyamatos lekérdezés nincs).
Teszt: `tests/iras-nyugta.test.mjs`. A pilotot nem érinti (ott nincs feladatlink).
**Írófelület: mentés, visszavonás, íróüzem (2026-11-23, KIADVA: `v2.2.0`, majd a mentésjelzés javításával `v2.2.1`, hosting + functions; élőben diákkal még nincs kipróbálva):** egy diák véletlenül kijelölte
és törölte a szövegét, az automatikus mentés az üreset mentette. Új: látható mentésjelzés és figyelmeztetés privát
ablakban, „Visszavonás” gomb, törlésvédelem (visszaállító sáv, újratöltés után is), íróüzem (teljes képernyő, behajtható
feladat, nagyobb betű, szószám-sáv), és a beadott szöveg megnyitható a nyugtán és a diáklinken. A `diakVisszajelzes`
változott (a várakozó válasz is visszaadja a diák szövegét): a kiadás ezért hosting + functions volt (`--only hosting,functions:wr`, mrashub). Tesztek:
`tests/iras-szerkeszto.test.mjs`, `iras-nyugta`, `iras-jelzes`, `functions` (a teljes sor az emulátorokkal: 644/644).
Helyi, Firebase-helyettesítős előnézetben ellenőrizve (asztali és telefonos méret). A pilotot nem érinti.
Ugyanekkor a `public/js/hub/sso.js` másolata a hub mostani `shared/sso.js`-ére frissült (`node scripts/hub-masolat.mjs D:/dev/Edtechhub`:
belépőkód csak az appok belépőoldalaira, WordNerd és Potluck az app-originek közt).
**Beadás letöltése és törlése a javítási sorból (2026-11-24, adatvédelmi javaslat; NINCS kiadva):**
minden kártyán „⬇️ Letöltés” (az eredmény szövegfájlként, `public/js/beadas-export.js`) és – feldolgozás alatt kivéve –
„🗑️ Törlés” megerősítéssel (új callable: `beadasTorles`; részletek: `mukodesi-leiras.md` 4.4). A szabályok nem
változtak (a törlés függvényen át megy), a hubban nincs teendő. **Kiadás: hosting + functions** (új függvény). Tesztek:
`tests/beadas-export.test.mjs`, `functions` (3 új), `callable-jogosultsag`; a teljes sor az emulátorokkal 656/656. Helyi
próbaoldalon (valódi CSS, Firebase nélkül) asztali és telefonos méretben ellenőrizve; élő függvénnyel még nem.
Új funkció, csak a `main`-en (a pilotra nem kerül).
**Ugyanekkor a csoportokra is (2026-11-24, NINCS kiadva):** a csoport oldalán (`csoport.html`) beadásonként Letöltés és
Törlés, diákonként „Diák törlése” (új callable: `csoportDiakTorles`), a Csoportok listán „Törlés” a csoport nevének
beírásával (új callable: `csoportTorles`; a linkjeit is lezárja és törli). Részletek: `mukodesi-leiras.md` 4.5. Két új
szerverhibakód: `torles_tul_sok_beadas`, `csoport_feldolgozas_alatt`. A teljes sor az emulátorokkal 667/667; helyi
próbaoldalon asztali és telefonos méretben ellenőrizve, élő függvénnyel még nem. **Kiadás: hosting + functions**
(három új függvény). Nyitott: a jogi dokumentumokban (`docs/jogi/`) érdemes rögzíteni, hogy a tanár bármikor törölhet.
**Emulátoros tesztek ezen a gépen:** a Java 26 nem jó, de van Java 21: PowerShellben
`$env:JAVA_HOME="C:\Program Files\Eclipse Adoptium\jre-21.0.11.10-hotspot"; $env:Path="$env:JAVA_HOME\bin;$env:Path"`, majd a `tests` mappában `npm test`.
**Munka előtt:** `git pull` (és `npm ci` a `functions`/`tests` mappában, ha a lockfájl változott). A OneDrive a másik gép
munkafájljait átszinkronizálja, a git-állapotot nem: 2026-11-23-án ettől látszott félkésznek a már kész hub-költözés.

**8e – teendők a bekapcsoláshoz (tulajdonos, ebben a sorrendben).** *Figyelem: a lista még a `writerev2`-re készült;
a prod azóta a `mrashub`-ban van, ezért a kulcs és az App Check-regisztráció a `mrashub`-ba kell, a címek
`review.mrandrewshub.com`, `mrashub-review.web.app`, `mrashub-review.firebaseapp.com`, és a mrashub többi appjára is hat
(egyeztetni a hubbal).*
1. Google Cloud Console → *reCAPTCHA Enterprise* API engedélyezése, és egy **webes kulcs** (pontozásos, nem jelölőnégyzetes)
   a prod címeire: `writing-review.web.app`, `writerev2.web.app`, `writerev2.firebaseapp.com` (és az egyéni domain, ha lesz).
2. Firebase-konzol → *App Check* → a webapp regisztrálása **reCAPTCHA Enterprise** szolgáltatóval, ezzel a kulccsal.
   A Firestore/Storage „Enforce” kapcsolóit NE kapcsold be (a tanári oldalak nem küldenek tokent).
3. A webkulcs a `config/prod.json` `app_check_kulcs` mezőjébe (nem titok) → commit → a kiadással kimegy a hosting.
4. A konzolon (*App Check → APIs → Cloud Functions*, metrikák) megnézni, hogy a diákoldali kérések **igazoltak**.
5. Csak ezután: `APP_CHECK=igen` a `functions/.env.prod`-ban → újabb kiadás (functions). Fordított sorrendben minden
   diák-beadás elbukna (401). Visszakapcsolás: a sor kiürítése és functions-deploy.
6. Jogi: a reCAPTCHA új adatfeldolgozó a diákoldalon (`docs/jogi/README.md`) – a jogásznak jelezni.

**8f – kiadás előtti ellenőrzés (2026-11-12, csak olvasás a prodon; részletek: `prod-atalakitas-terv.md` 8f).**
**Állapot (2026-11-13): az 1–5. pont kész, a `v2.0.0` kiment.** Ellenőrizve (csak olvasás): az Actions futás sikeres, a
prodon az `iras.html`, `visszajelzes.html`, `csoport.html` kiszolgálva, a régi `beadas.html` 404. **Hátra: a 6. pont.**
PowerShell 5.1-ben a `&&` nem működik: a címke két külön parancs (`git tag v2.0.0`, majd `git push origin v2.0.0`).
Az eredeti teendőlista (a címke ELŐTT, ebben a sorrendben):
1. **Cloud Scheduler** (az új, ütemezett `takaritas` függvényhez; a prodban még nincs bekapcsolva, és a CI fióknak nincs joga
   bekapcsolni):
   `gcloud services enable cloudscheduler.googleapis.com --project writerev2`
   `gcloud projects add-iam-policy-binding writerev2 --member=serviceAccount:github-deploy@writerev2.iam.gserviceaccount.com --role=roles/cloudscheduler.admin`
2. **A régi prod-adatok törlése** (régi diákfiókok, osztályok, beadások, fotók) – a tulajdonos döntése és végrehajtása.
3. **A 8 régi függvény törlése** (a nem interaktív CI-deploy törlést nem végez, hanem leáll). Ettől a régi prod-felület
   (osztály, diákbelépés) nem működik tovább – a prodnak nincs éles felhasználója, és a következő lépés a kiadás:
   `firebase functions:delete beadasFeldolgozas diakEltavolitas diakJelszoVisszaallitas fejlodesDiak fejlodesLista kulcsKeszites osztalyLetrehozas osztalyhozCsatlakozas --region europe-west1 --project prod`
4. GitHub → Settings → Environments → `prod` → **Required reviewers** (különben a címke jóváhagyás nélkül megy ki).
5. Címke: `git tag v2.0.0 && git push origin v2.0.0` (nagy verzióváltás: új termék a prodon).
6. Kiadás után a prodon élőben végigpróbálni (tanári regisztráció, feladat, link, beadás telefonról, értékelés, jóváhagyás,
   diáklink), és a konzolon megnézni, hogy a `takaritas` ütemezett feladat létrejött.

A Firestore-indexek nem akadályozzák a kiadást: a régiek közül három (`beadasok: diak_id+letrehozva`,
`feladatok: osztaly_id+aktiv+hatarido`, `osztalyok: tanar_id+letrehozva`) a prodon marad, a deploy nem törli (ártalmatlan;
később a konzolon törölhető).

**Helyi végigpróbálás emulátorokon (2026-11-12): sikeres.** Valódi függvényekkel, `demo-wr` projektazonosítóval (semmilyen valódi
projektet nem ér el), prod-beállításokkal (kvóta), az AI helyett egy előre betöltött `fetch`-helyettesítővel (a kódhoz nem nyúl).
Végigment: tanári belépés → feladat → csoport → link csoporttal → diák beadás (két becenév; a foglalt becenév elutasítva) →
diáklink jóváhagyás előtt (várakozik) → értékelés indítása (sor + háttér-trigger) → javító ablak (jelzések, AI, jegyjavaslat) →
jóváhagyás → diáklink (jegy, pontok, szöveg; AI-nyersanyag nélkül) → második link, automatikus párosítás becenév szerint →
csoport-diákok, fejlődés-nézet (Profi) → összevonás és leválasztás → osztályelemzés → kvóta (3 egység: 2 értékelés + 1
elemzés). Szerveroldali hiba nem volt. **Talált és javított hibák:** három elavult szöveg (a feladat mentésének üzenete, a
bemutató két lépése, a javítási sor súgója nem létező szűrőnévvel); regressziós teszt: `tests/prod-szovegek.test.mjs`. A pilot
ágon ezek a szövegek helyesek (ott van osztály és automatikus AI), oda nem kell átvinni.

**Emulátoros tesztek másik porton (2026-11-12):** a tesztek a `firebase emulators:exec` által beállított címet használják
(`FIRESTORE_EMULATOR_HOST`, `FIREBASE_STORAGE_EMULATOR_HOST`), alapból 8080/9199. Ha a 8080 foglalt (pl. egy másik
projekt emulátora fut), egy ideiglenes konfiggal más porton is futtatható (`--config`, a `firebase.json` másolata más
`emulators` portokkal). (a kiadás előtt
teljes végigpróbálás a helyi Firebase-emulátorokon: link, beadás, értékelés, jóváhagyás, diáklink, csoport, fejlődés).
**Emulátoros tesztek helyben (2026-11-12):** a gépen van Java 21 JRE (`C:\Program Files\Eclipse Adoptium\jre-21.0.11.10-hotspot`);
Git Bash-ben `export JAVA_HOME=".../jre-21.0.11.10-hotspot" PATH="$JAVA_HOME/bin:$PATH"`, majd `cd tests && npm test`
– így a teljes csomag (702 teszt) helyben is lefut.

## 0. Utolsó munkamenet összegzése (2026-10-05) – ha másik gépen folytatod, ezt olvasd először

**Kész és élesben van** (pilot és prod is; a `main` a GitHubon a `976ecd9`-nél és az azt követő
jegyzet-commitnál tart, a prod a `v1.4.0` címkén fut, 2026-10-09 (AI-kvóta)):

- az éles kipróbálás hibái javítva és deployolva: egyéni jegyskála mentése, a feladatleírás (helyzet +
  cikk összefoglalva + teendő, E/2), jegyjavaslat a leveles javításnál, a visszajelzés minden mezője a
  kért nyelven, a diák szövege bekezdésekre tagolva (részletek az 5. pontban);
- a prod ellenőrző lista lezárva (EU-s tárhely, CORS, Firestore-mentés, költségkeret; a számlázás
  egy számlán, lásd 5.);
- **CI/CD kész**: tesztek PR-on és `main`-en; prod-kiadás címkére, kézi jóváhagyással
  ([`ci-cd.md`](ci-cd.md)). A pilot szándékosan kézi deploy (a kollégák éles munkára használják,
  funkcióban nem bővül).

**Másik gépen mire figyelj:**

- A prod kiadása **már nem a saját terminálodról megy**: `git tag vX.Y.Z && git push origin vX.Y.Z`,
  majd a GitHubon (Actions) jóváhagyod. A tesztek a GitHubon futnak (Java 21), helyben nem kell
  emulátor, ha csak kiadsz.
- Helyi emulátoros tesztekhez Java 21 kell (a Java 26 nem jó); lásd 2.
- A `gcloud` és a `firebase` CLI belépését (`hudenagymail@gmail.com`) a másik gépen újra el kell
  végezni. Git Bash-ben a beillesztés **Shift+Insert**, nem Ctrl+V.
- A Claude (MI) a prod éles beavatkozásait (deploy, IAM, titkok olvasása) a munkamenetben nem
  futtathatja; ezeket te végzed a saját terminálodon.

**Következő lépés:** a **D. lépés – kereskedelmi funkciók** (6. pont): érdemes a **tanári
önregisztrációval** kezdeni (a legközvetlenebb akadály a külső tanárok bevonása előtt), visszaélés-
védelemmel (diák nem szerezhet tanári jogot); utána kvóta/csomagok, fizetés, jogi dokumentumok, EU-s
AI-feldolgozás, egyéni domain. **Éles gyerekadat előtt az adatvédelmi kérdéseket tisztázni kell.**
A D. lépés új funkciói a pilotra ne hassanak (a kvóta a környezeti konfigon át, `kvota`).
Nagyobb munka, tervezéssel kezdd: `kornyezetek-terv.md` 5.

## 0/c. AI-használat mérése és admin nézet (2026-10-05) – **pilotra deployolva (14b97eb)**, prodra a `v1.3.0`-val kiment

A kvóta előtti lépés: **mérni kell, mennyibe kerül egy dolgozat**, mert a csomagárak csak mért adatból
számolhatók. Mindkét környezetben fut, korlát nélkül.

- Minden Gemini-hívás tokenszáma az `ai_hasznalat` gyűjteménybe kerül (`functions/ai-hasznalat.js`,
  `aiHasznalatNaplo` az `index.js`-ben); az `aiHivas()` 4. paramétere a kontextus (tanár, művelet,
  feladat, beadás, mód). Új AI-hívóhelynél a kontextus kötelező (teszt védi: `tests/ai-hasznalat.test.mjs`).
- Új admin oldal: **📈 AI-használat** (`public/ai-hasznalat.html`, callable: `aiHasznalatJelentes`) –
  összesítés, bontások és egy csomagár-**számoló**. Lásd `mukodesi-leiras.md` 4.7.
- **Deploy-hatás:** új Firestore-szabály (`ai_hasznalat`: kliensnek tiltva), módosított függvények, új
  függvény (`aiHasznalatJelentes`), új lap. **Pilot** (a mérésért): `node scripts/deploy.mjs pilot --only
  hosting,functions,firestore:rules`. **Prod:** címkés kiadással. A pilotra 2026-10-05-én kiment (hosting, functions, `firestore:rules`); a prodon addig nem mér, amíg nincs új címkés kiadás. A `gemini-3.7-flash` ára ugyanannyi, mint a 3.8-é (a tulajdonos megerősítése), így nincs ismeretlen árú modell.
- **Az első éles mérés (pilot, 13 dolgozat, 1 rövid levél-feladat):** ~$0,022 / dolgozat (átírás ~$0,012 +
  értékelés ~$0,010; a tanári oldal +8%). A költség nagy része a kimenet+gondolkodás tokenje (átírás:
  ~2900 / hívás egy ~150 szavas levélnél). A kifejtős mód és a többoldalas beadás még nincs mérve.
- **Gondolkodási szint (2026-10-06, kód kész; a PILOTRA deployolva (functions), a PRODRA a `v1.3.0`-val kiment):** az átírás
  (`aiHivas("atiras")`, leveles és kifejtős egyaránt) `thinkingConfig.thinkingLevel: "low"`-val megy
  (`GONDOLKODAS` az `index.js`-ben; teszt: `tests/gemini.test.mjs`). A 3.8/3.7 Flash alapértelmezése
  `medium`, kikapcsolni nem lehet, a `minimal` csak a Flash-Lite-on érvényes. Az értékelés, rubrika és
  elemzés változatlan. **Deploy:** a pilotra kiment (`node scripts/deploy.mjs pilot --only functions`,
  mind a 14 függvény frissült); a prod címkés kiadással (és ott a mérés is csak ezzel indul). **Utána ellenőrizni:** az átírás pontossága a
  mintadolgozatokon (rosszabb félreolvasás?), és az admin nézeten a „Submission: transcription (photo)”
  átlaga ($0,0119-hez képest). Az értékelés gondolkodásának csökkentése csak összehasonlító mérés után.
- **Offline mérés 4 valódi levélen (2026-10-06, 2 szint × 2 futás):** `low` ~74–82%-kal olcsóbb átírásnál, a
  felismerés nem rosszabb, és hűségesebb a diák hibáihoz (a `medium` csendben javít: „actualy”→„actually”).
  A leveles átírás promptja nem tiltotta az áthúzott szöveget: `low`-nál élő szövegként vagy „[áthúzva: …]”
  jelölővel került az átiratba. **Javítva** (a prompt kihagyatja, jelölő nélkül; a kifejtős promptban már
  megvolt), újramérve: a jelölők és a kihúzott szavak eltűntek. **Ismert maradék:** a `low` a 2. levélen
  mindkét futásban kihagyta a „lazy” szót (egy kihúzott szó mellett). A prompt-javítás és a
  gondolkodási szint **a pilotra deployolva** (2026-10-06, functions, mind a 14); **a prodra a `v1.3.0`-val (2026-10-07) kiment**
  (címkés kiadás kell, és ott a mérés is csak azzal indul).
- **Éles igazolás a pilotban (2026-10-09, 7 új dolgozat a deploy után):** átírás $0,0119 → **$0,0036** / hívás
  (−70%, kimenet+gondolkodás ~2900 → ~700 token), az értékelés változatlan ($0,0102). Dolgozatonként
  ~$0,022 → **~$0,014**; az értékelés most a költség ~74%-a. A tulajdonos szerint az átiratok jók, nem
  lényegesen rosszabbak. A számoló kevert átlagból dolgozik (régi+új), ezért az ajánlott 100 dolgozatos ár
  €8,50 → €7,50; kb. 20–30 új beadás után lesz pontos. **Következő lehetséges lépés:** az értékelés
  gondolkodásának visszavétele – csak pontszám-összehasonlító mérés után (az értékelés megy a diákhoz).
- **Átírás-összehasonlító szkript (offline, meglévő fotókon):** `scripts/atiras-osszehasonlitas.mjs`
  (teszt: `tests/atiras-osszehasonlitas.test.mjs`). Ugyanazokat a fotókat átírja `medium` és `low` szinttel
  (az éles `geminiKeres`-sel, prompttal, sémával; Firebase-t nem érint), kiírja a költséget és a szó-szintű
  eltérést, a „zajt” (a viszonyítás 2. futása) is. **Melyik olvas jobban:** ehhez a fotó mellé `<név>.txt` kell, a
  diák szövegével szó szerint, hibákkal együtt – ilyenkor szintenkénti hibaarányt is számol. A fotók a `tests/dolgozatok/` alá menjenek (gitignore-olt).
  Futtatás: `$env:GEMINI_API_KEY = (firebase functions:secrets:access GEMINI_API_KEY --project pilot)`, majd
  `node scripts/atiras-osszehasonlitas.mjs tests/dolgozatok/levelek`. Az app 1500 px-re kicsinyít feltöltéskor;
  ezt a szkript `sharp`-pal utánozza (`cd tests && npm i --no-save sharp`).
- **AI-kvóta (2026-10-09, a `main`-en; a PRODRA kiment a `v1.4.0` címkével, a pilotban ki van kapcsolva):**
  csak a **prodon** él (`kvota` kapcsoló a `functions/.env.<környezet>`-ben; a pilotban ki van kapcsolva, ott
  semmi nem korlátozódik és semmi nem íródik – teszt védi). Csomagok (`functions/kvota.js`, egy helyen):
  **`ingyenes` 20 egység EGYSZERI** (nem újul meg; az önkiszolgáló tanári regisztráció alapcsomagja),
  **`alap` 150 egység/hó**, **`korlatlan`** (csak az admin adhatja). Terv: alap ~€7/hó; nagyobb csomag
  (500) szándékosan nincs – ha valakinek elfogy a 150, az adat az árazáshoz (egy sor hozzáadás). Egység: beadás
  1, feladatlap-javaslat 1, osztályelemzés 1, kifejtős kulcs 2 (a kulcs költsége nincs mérve). Menete: foglalás
  tranzakcióban a beadás-foglalás ELŐTT (elfogyott keretnél a beadás állapota érintetlen), hibánál és
  „kihagyva”-nál visszaadás. A kód a használatot `tanarok/{uid}/hasznalat/{osszes|ÉÉÉÉ-HH}` alá írja.
  Új szerver-hibakód: `kvota_elfogyott_egyszeri`. **Hiányzik:** fizetés (Stripe; addig az admin állítja a
  csomagot a Felhasználók oldalon), az ingyenes keret elfogyása utáni „fizess” felület, jogi dokumentumok,
  EU-s AI-feldolgozás. **Teszt:** `tests/kvota.test.mjs` (tiszta), `tests/kvota-adatbazis.test.mjs` (emulátor –
  ezt az MI nem tudta futtatni, mert a környezetében az emulátor nem indul el; **futtasd a saját
  terminálodból: `cd tests && npm test`**, Java 21-gyel, lásd 2.).
- Az első mérés: a 10 fős tesztóra a pilotban (valódi dolgozatok). Mérés előtt a pilotot deployolni kell.

## 0/b. Tanári önregisztráció (2026-10-05) – kód kész, **prodra deployolva (v1.1.0)**

A D. lépés első része a `main`-en van (commit `6cd81c9`), a **prodra a `v1.1.0` címkével kiment**
(2026-10-05), a **pilotra nincs deployolva** (ott nincs is rá szükség, a választó rejtve van).
**Eltérés:** a GitHub `prod` environmentjén **nincs „Required reviewers”**, ezért a kiadás
jóváhagyás nélkül ment ki. A `docs/ci-cd.md` szerint kellene (Settings → Environments → prod →
Required reviewers); ezt a tulajdonos állíthatja be.

- Regisztrációs űrlap: „Diák vagyok / Tanár vagyok” választó **csak a prodban** (`tanari_onregisztracio`
  a `config/*.json`-ban). Tanárnál megerősített e-mail kell; a tanári jogot a `tanariRegisztracio`
  Function adja (megerősített e-mail + `tanari_kerelem` + nincs diákmúlt). Részletek:
  `mukodesi-leiras.md` (Szerepek), `kornyezetek-terv.md` 5.0.
- **Deploy-hatás:** a **prod** deployán (címke) a tanári regisztráció **azonnal éles lesz** – kvóta
  nélkül, mert a kvóta még nincs megépítve; ez a tulajdonos döntése (a regisztrációs cím nincs
  reklámozva). A **pilot** deployán a Firestore-szabály és a függvény frissül, de a pilotban a
  választó rejtve van, a függvény pedig elutasít (`onregisztracio_ki`): a pilot viselkedése változatlan.
  A prod deploy **tartalmaz szabályváltozást** is (`firestore:rules`), a függvény új: `tanariRegisztracio`.
- **Prod-teendő a konzolon (a tulajdonosé):** Authentication → Templates → *Email address
  verification*: a levél feladója/szövege/nyelve itt szabható (a kód a felület nyelvét küldi el). Az
  Authentication engedélyezett domainjei között a prod cím már szerepel (B. lépés).
- **Nyitott:** kvóta/próbacsomag (5.1), eldobható e-mail-címek elleni védelem (a megerősítés csak a
  cím birtoklását bizonyítja), iskolai meghívó/domain. A kvótáig a prod nyilvános kiadása nem javasolt.

## 0/d. Pilot-deploy (2026-10-11) – a pilot a `f69b887` kódon fut

`node scripts/deploy.mjs pilot --only hosting,functions,firestore:rules` sikeresen lefutott (a Stripe-titkok nélkül). A pilotban most van: beírt dolgozat és jelzések,
fejlődés-követés, osztályelemzés, színválasztó, új nyitóoldal (árak nélkül), az auditkörök javításai, helyi betűtípusok, az új magyar szövegek. A fizetési függvények
(`stripeWebhook`, `fizetesIndit`, `fizetesKezeles`, `szamlazandoLista`, `szamlaJeloles`) létrejöttek, de a pilotban `fizetes_ki`-vel válaszolnak. A prod nem változott.
**Hátra (ellenőrzés):** a fejlődés-követés nem kér-e összetett indexet; a beírt dolgozat végigpróbálása; a régi service worker frissülése a kollégáknál.

## 0/e. AI-szolgáltató kapcsoló (2026-11-04) – a kód mindkét szolgáltatót tudja; **a pilot 2026-11-05 óta ismét Geminin fut** (deployolva), a prod a régi kódon (Gemini)

- Kapcsoló: `AI_SZOLGALTATO=claude` a `functions/.env.<alias>`-ban; nélküle (vagy bármi más értékkel) Gemini.
  Váltás: a sort átírni és újra deployolni a functions-t.
- **Miért vissza (2026-11-05):** egy osztályteszten Claude (Sonnet 5.5) jóval szigorúbban pontozott. A 11 dolgozatot
  a `scripts/gemini-osszevetes.mjs` (csak olvas, nem ír vissza) Geminivel is lefuttatta: átlag 47% (Claude) vs 66% (Gemini),
  9 dolgozatnál jobb jegy, a beírt (átírás nélküli) dolgozatoknál is. Az átiratok csak 3–8%-ban tértek el (szószinten):
  a különbség a PONTOZÁSBÓL jön (a Geminire hangolt értékelő prompt), nem az olvasásból. Ha valaha újra Claude, az
  értékelő promptot hozzá kell hangolni.
- Claude-nál minden lépés `claude-sonnet-5-5` (az átírás `effort: "low"`-val, a többi a modell alapértelmezésével),
  tartalék modell nincs. A hívás a `claudeKeres()`-ben (`index.js`): a Gemini-formátumú részeket és sémát ott
  alakítjuk át (`claudeTartalom`, `claudeSema`), a hívók változatlanok. Ár: `ai-hasznalat.js` ARAK; a Claude
  a gondolkodást a kimenetben számolja, ezért ott a `gondolkodas` mező 0. Teszt: `tests/claude.test.mjs`.
- **Hangolási mérés (2026-11-27):** `scripts/claude-osszevetes.mjs` (csak olvas; a prod Geminivel javított dolgozatait
  Claude-dal – vagy `--szolgaltato gemini`-vel – újraértékeli), prompt-változatok a `scripts/claude-hangolas/` alatt, az
  eredmények a gitignore-olt `tests/dolgozatok/claude-hangolas/`-ban. 13 dolgozat (egy B2-es feladat), a tanári jegyhez mérve:
  az éles prompt −12,1 pp (jegyegyezés 3/13), a `v4-feladatfuggetlen` −2,4 pp (6/13) – csak azt kéri számon, amit a
  feladat kér, arányos sávokkal és a feladat félreértésének szabályával. Maradék gond: a skála összenyomott (fent kevés,
  lent kicsit sok pont). Érettségi sávokkal (`v2`/`v3`) a tanár vak pontozásához a v3 már közel van. Tanulság: kitalált
  tartalmi elvárás (amit a feladat nem kér) szigorúvá teszi a Claude-ot; a sávok jelentésének pontosítása segít.
  Az éles prompt még változatlan.
- Az Anthropic ajándékkerete 2026-11-30 körül lejár (utána a saját feltöltött egyenleg megy). A pilot titkában
  (`ANTHROPIC_API_KEY --project pilot`) régi, már nem érvényes kulcs van; a mérés új kulccsal ment, a titkot még nem cseréltük.
- A titok a pilot-projektben van (a CLI a deploynál megköveteli). Új kulcsnál:
  `firebase functions:secrets:set ANTHROPIC_API_KEY --project pilot`, utána `node scripts/deploy.mjs pilot --only functions`.
  A Gemini-kulcs továbbra is deklarált (a visszaváltáshoz).
- Ha a kulcs nem munkaterülethez kötött (400: „must include the anthropic-workspace-id header”), a
  `functions/.env.pilot`-ba kell az `ANTHROPIC_WORKSPACE_ID=wrkspc_...` (nem titok; Console → Settings → Workspaces).

## 1. Hol tart most

- **Két telepítés, egy kódbázis** (lásd [`kornyezetek-terv.md`](kornyezetek-terv.md)):

  | | **pilot** (a kollégák használják, éles munkára is) | **prod** (kereskedelmi, még üres) |
  |---|---|---|
  | Firebase-projekt | `writingreview-41e59` | `mrashub` (2026-11-17 előtt `writerev2`) |
  | Cím | <https://writingreview-41e59.web.app> | <https://review.mrandrewshub.com> (régen <https://writing-review.web.app>) |
  | `firebase --project` alias | `pilot` (és `default`) | `prod` |
  | Alapnyelv | magyar | angol |
  | Firestore | `(default)`, `eur3` | `(default)`, `eur3` (lásd 5.) |
  | Funkciók | `europe-west1` | `europe-west1` (mind a 12 fent van) |
  | Kvóta/előfizetés | nincs | a kód jelzi (`kvota`), **még nincs megvalósítva** |
  | „TESZT” sáv | nincs (a kollégák éles munkára is használják) | nincs |

  **Mindkét környezet a 2026-10-02-i kódon fut** (a `main` `e87d500` commitjáig: minden javítás
  deployolva a pilotra és a prodra), és a tulajdonos mindkettőn **végigpróbálta a teljes kört
  magyarul és angolul** (osztály → feladat → beadás fotóval → AI → jóváhagyás → diák nézete): minden jó.
- **CI/CD működik** (GitHub Actions): a `main`-re és a PR-okra lefutnak a tesztek; a prod-kiadás
  verziócímkére, kézi jóváhagyással megy (a `prod` environment védi, a címkék szabálya: Tag `v*`).
  Hitelesítés: Workload Identity Federation a `writerev2` `github-deploy` szolgáltatásfiókjával.
- **Kétnyelvű (magyar/angol) felület kész**, a teljes felületre: diák és tanári oldalak,
  kifejtős modulok, bemutató. A szerveroldal is: feladatonként állítható visszajelzés-nyelv
  (`rubrika.kimeneti_nyelv`), kódolt szerverhibák.
- A `main` ág és az `origin/main` megegyezik (GitHub: `mistagee83/writingreview`); az A. és B. lépés
  a `main`-en van. A régi `claude/happy-ritchie-kel1hp` és `kvota-wip` ág be volt olvasztva, 2026-11-12-én törölve (helyben és a GitHubon).
- **Cél:** nemzetközi piac, elsősorban nyelvtanároknak; a mostani (magyar, pilot) verzió
  megmarad kollégákkal való teszteléshez. Konkrét célország még nincs.

## 2. Másik gépen indulás

```bash
git clone https://github.com/mistagee83/writingreview.git
cd writingreview
(cd functions && npm install)
(cd tests && npm install)
```

- **Node 24** kell (a `functions` ezt írja elő). Firebase CLI: `npm i -g firebase-tools`, majd
  `firebase login` (a `hudenagymail@gmail.com` fiókkal, ami mindkét projekthez hozzáfér).
- A projektek a `.firebaserc`-ben: aliasok `pilot` (= `default`) és `prod`; a hosting-célok
  (`targets`) kötik, melyik projekt melyik hosting-oldalra deployol (prod → `writing-review`).
- Titkok (Gemini API-kulcs) projektenként a Firebase-ben vannak (`GEMINI_API_KEY` secret, a
  két projektben **külön kulccsal**), repóban nincs. Új gépen nem kell újra beállítani.
- **Emulátoros tesztekhez Java 21** kell (Java 26-tal nem indul). Windowson egy Java 21 JRE-vel
  futtatva: `JAVA_HOME` és `PATH` állítása a futtatás idejére.
- Az admin-kinevezéshez (`szerep.mjs`) `gcloud auth application-default login` is kell.
- **Nem része a repónak** (szándékosan): `dist/` (a build generálja), `tests/dolgozatok/`
  (valódi diákmunkák, szerzői anyag), `node_modules/`. Ha a mintadolgozatokra szükség van,
  azokat kézzel kell átvinni.
- Helyi előnézet: `.claude/launch.json` – `writingreview` (a `public/` mappa, 5500-as port) és
  `writingreview-dist` (a `dist/`, 5501). **Figyelem:** a helyi szerver és a service worker
  gyorsítótárazza a fájlokat; régi tartalom látszhat. Ilyenkor a böngészőben a service
  workert és a gyorsítótárat törölni kell (vagy privát ablak).

## 3. Mindennapi parancsok

| mit | hogyan |
|---|---|
| Tesztek (emulátor nélkül) | `for f in tests/*.test.mjs; do node --test $f; done` – a `rules`, `claim`, `functions` tesztet kihagyva |
| Tesztek emulátorral | `cd tests && npm test` (Firestore-emulátor, **Java** kell – lásd 5.) |
| Build | `node scripts/build.mjs` (a `dist/`-et csinálja; a deploy is lefuttatja) |
| A kifejtős kliensmodul újragenerálása | `node scripts/kifejtos-kliens.mjs` (a `public/js/kifejtos.js` GENERÁLT, a `functions/kifejtos.js`-ből; **ne szerkeszd kézzel**) |
| Prod kiadás (CI/CD) | **verziócímkével:** `git tag v1.0.1 && git push origin v1.0.1` → tesztek → **kézi jóváhagyás a GitHubon** (Actions → Review deployments) → deploy a prodra. Lásd [`ci-cd.md`](ci-cd.md). A pilotra nincs automatikus deploy |
| Deploy | **`node scripts/deploy.mjs pilot [--only ...]`** és **`node scripts/deploy.mjs prod --yes [--only ...]`** (a prod `--yes` nélkül nem megy). Ez köti össze a buildet (`WR_ENV`) és a projektet; sima `firebase deploy` a pilotra menne, de nem a prod konfiggal épülne. Részek: `--only hosting`, `--only functions`, `--only firestore:rules,firestore:indexes,storage` (a szabályok/indexek csak ha változtak) |
| Build adott környezetre | `node scripts/build.mjs [--env prod]` (alapból pilot; a dist-be a `config/<env>.json` kerül) |
| Első admin / szerep kinevezése | `cd functions && node scripts/szerep.mjs email@x.hu tanar admin --projekt <projekt-id>` (előtte `gcloud auth application-default login`; `--projekt` nélkül a **pilot**) |

## 4. Hogyan épül a kétnyelvűség (röviden)

- `public/js/i18n.js` – `t('kulcs', {param})`, `data-i18n*` attribútumok, nyelvválasztó.
  Szótárak: `i18n-hu.js` (forrásnyelv), `i18n-en.js`. **A két szótár kulcskészlete azonos
  kell legyen** (a teszt ellenőrzi).
- Új szöveg: először a magyar szótárba, utána az angolba; a HTML-ben marad a magyar tartalék.
- **A teszt védi a hibákat:** `tests/i18n.test.mjs` – azonos kulcsok és `{helyőrzők}`, nincs
  beégetett magyar szöveg az átalakított lapokban, **minden lap szkriptje szintaktikailag
  érvényes** (ezt azért vettük be, mert egy idézőjel-hiba a `diak.html`-t betölthetetlenné
  tette, és semmi más nem fogta meg).
- Szerver: a hibák `details.kod`-ot hordoznak (`functions/index.js`, `HIBA_SZOVEG`); az AI
  kimenet nyelvét a `kimenet()` adja (`functions/kifejtos.js`); lásd
  `tests/kimenet.test.mjs`.
- Új nyelv felvétele: `mukodesi-leiras.md` 13.4.

## 5. Ismert hiányosságok és figyelmeztetések

- **JAVÍTVA A `main`-EN (`d779b9f`), 2026-12-08; A PRODON KIADVA (`v2.6.1`), a hub `firestore.rules`-a is élesben: a feladat törlése árván hagyta a
  diákadatot (biztonsági audit 2026-11-29, X-3 / WR-4).** A kliens csak a `feladatok/{id}` dokumentumot törölte: a
  beadások (értékeléssel) a 12 hónapos takarításig, az osztályelemzés (`feladatok/{id}/elemzes`, szó szerinti
  diákidézetek) örökre megmaradt, a feladatlap a Storage-ban. Javítás: új callable `feladatTorles` (beadások +
  értékelések, linkek + becenév-foglalások, csak itt beadó csoport-diák, feladatlap – ha a másolat nem használja –,
  feladat + elemzés); a napi `takaritas` a 12 hónapnál régebbi, az árva és a beadás nélküli elemzést is törli.
  Tesztek: `tests/functions.test.mjs` („feladat törlése: …”, „takarítás: az osztályelemzés …”), `tests/rules.test.mjs`.
  **Kiadás:** hosting + `functions:wr` (új címke), UTÁNA a hub `firestore.rules`-ában a `feladatok` `allow delete`
  → `if false` (az itteni másolatban már így van). **Pilot:** a `pilot` ágon ugyanez a kliensoldali törlés van
  (`public/feladatok.html`), nincs javítva.
- **JAVÍTVA A `main`-EN (`e5e493a`), 2026-11-23; A PRODON KIADVA (`v2.2.1`): a diák írófelületén (`iras.html`) a mentésjelzés ugráltatta a felületet.** A „Mentés…” ↔ „✓ Mentve … · 14:05” csere telefonon minden leütésnél új sorba törte az eszközsort. Most a felirat végig látszik, gépelés közben csak halványul, fix alapszélességű, nem törik. A `pilot` ágon ez az oldal nincs meg. Regressziós teszt: `tests/iras-szerkeszto.test.mjs` („mentésjelzés: …”).
- **JAVÍTVA A `main`-EN (`eb595d9`) ÉS A `pilot` ÁGON (`d5625be`), 2026-11-12; A PILOTBAN DEPLOYOLVA, A PRODON MÉG NEM: az AI-használat mérése a beírt dolgozatot nem
  számolta futásnak.** A jelentés (`functions/ai-hasznalat.js`, `jelentesOsszeallitas`) a javítási futást az átírási
  hívásnál számolta, a beírt dolgozatnak viszont nincs átírása: a költsége beszámított, a darabszáma nem, ezért a
  dolgozatonkénti átlag (és a számoló ajánlott ára) túl magasra jött ki. Javítás: a futás az értékelési hívás
  (`beadas_ertekeles`), minden futásban pontosan egy van. Regressziós teszt: `tests/ai-hasznalat.test.mjs` („a beírt
  dolgozat … is egy futás”). **Pilot:** deployolva (2026-11-12, `--only functions`,
  mind a 25 függvény frissült). (Az `eb595d9` a `main`-en véletlenül két
  pilot-szkript törlését is tartalmazza – a 2b úgyis törölte volna őket; a pilot ágra csak a javítás került.) **Prod:** a régi kódon fut; a prod az átalakítás kiadásával kapja meg.
  Csak a jelentés számolása változik, a tárolt adat nem: a javítás visszamenőleg is helyes átlagot ad.

- **JAVÍTVA MINDKÉT KÖRNYEZETBEN (pilot 2026-11-05, prod 2026-11-09, `v1.19.1`): a diák nem tudott beadni.** A `beadas.html`
  a beadási felületet a módváltozók (`BEADASI_MOD` stb.) létrehozása előtt jelenítette meg →
  `ReferenceError`, sem fotós, sem beírós felület nem látszott, egyetlen új beadásnál sem
  (a `340bb97`, azaz a **v1.10.0** óta). Javítás: a döntés a script végére került; regressziós
  teszt: `tests/beadas-sorrend.test.mjs`. **Pilot: deployolva** (2026-11-05, `--only hosting`,
  élőben ellenőrizve: fotós és beírós felület is megjelenik). **Prod: deployolva**
  (2026-11-09, `v1.19.1` = `1065ba8`, GitHub Actions; a kiszolgált `beadas.html` a javított sorrendű).
  A prodon diákfiókkal élőben nem próbáltuk ki (a kód azonos a pilotban ellenőrzöttel). A címke a
  Claude-kapcsolót is vitte; a prodon nincs `AI_SZOLGALTATO`, ott Gemini marad.

- **Pilot: önkiszolgáló tanári regisztráció BEKAPCSOLVA (2026-10-13, a tulajdonos döntése, pilotra deployolva):** a pilotban is van „Tanár vagyok” regisztráció (megerősített e-mail → automatikusan tanár). **A pilotban nincs AI-keret (`kvota: false`), ezért minden regisztrált tanár korlátlanul költhet** – kevés kolléga használja, de ha a cím szélesebb körbe kerül, a kvótát (vagy a kapcsolót vissza) be kell állítani: `config/pilot.json` + `functions/kornyezet.js`.

- **Diákregisztráció e-mail nélkül (2026-10-13):** a diák felhasználónévvel regisztrál és lép be
  (`public/js/azonosito.js`; a háttérben kitalált `<név>@diak.invalid` cím, valódi e-mailt nem
  tárolunk), **Google nélkül**. A belépő és a regisztrációs űrlapon „Diák vagyok / Tanár vagyok”
  választó van: a diáknak csak felhasználónév + jelszó, a tanárnak e-mail, Google és e-mailes
  „Elfelejtett jelszó”. Diák jelszavát az osztályának tanára (🔑 az osztály névsorában) vagy az admin
  (Felhasználók oldal) állítja vissza: új ideiglenes jelszót kap (`diakJelszoVisszaallitas` Function).
  Régi, Google-lal regisztrált diákfiók a „Tanár vagyok” nézetben még be tud lépni Google-lal, de
  jelszót nem lehet neki adni. **A pilotra deployolva (2026-10-13, hosting + functions); a prod a régi
  űrlapot használja, ott a címkés kiadás vár.**

- **Bemutató, megoldókulcs és admin szövegek (2026-10-10):** a `tura.*`,
  `kf.*`, `kj.*`, `admin.*`, `aih.*` átnézve. Természetesebb útmutatók,
  pontosabb jogosultsági és pontozási üzenetek, javított árszorzó-felirat és
  a/an példák. A HTML-tartalékok frissítve; a kulcsok és helyőrzők változatlanok.
  144 célzott teszt és a pilot build sikeres. **Pilot és prod is még a korábbi
  szövegeket használja; a javítások deployra várnak.** A `szerver.*` még hátravan.

- **Diákoldalak szövegei (2026-10-10):** a `diak.*`, `beadas.*`, `vj.*` és
  diákstátuszok átnézve. Javított szórend, egyszerűbb állapot- és hibaüzenetek,
  pontosabb fotózási útmutató; a HTML-tartalékok is frissítve.
  38 célzott teszt és a pilot build sikeres. A módosítások **pilot és prod
  környezetben is még deployra várnak**.

- **Magyar szövegstílus (2026-10-10):** az irányelvek a `docs/magyar-szovegek.md`-ben.
  A belépés/regisztráció (`index.*`, `auth.*`) szövegeit átnéztük, a magyar felületen
  az „átirat” helyett „leirat” szerepel. A kulcsok és helyőrzők változatlanok.
  Következő kör: tanári főoldal, osztályok, feladatok, javítási sor.
  A szövegjavítások **pilot és prod környezetben is még deployra várnak**.

- **DEPLOY ÁLLAPOT (2026-10-10):** a fejlődés-követés és az osztályelemzés az Alap csomagba (5/f) a **`v1.8.0` címkén a prodra jóváhagyásra vár** (a tulajdonos hagyja jóvá a GitHubon).
  A **színválasztó (B, 5/g) csak a commitban van, NINCS címkézve és deployolva**: a prodon ez egy újabb kiadás (pl. `v1.9.0`). A **pilot a régi kódot futtatja**, ahova szándékosan nem megy semmi, ami
  a csomagokról/fizetésről szól; a pilotra csak a fejlődés-követés kerülhet, a tulajdonos kérésére: `node scripts/deploy.mjs pilot --only hosting,functions:fejlodesLista,functions:fejlodesDiak`
  (a teljes functions-deploy a Stripe-titkokat várná a pilotban is). Pilotban a csomag-megjegyzések és a zárak maguktól nem látszanak (nincs kvóta/fizetés), a színválasztó viszont mindenkinek nyitott.
- **Külső audit 5. kör (tesztek):** a gyenge tesztek javítva; új `storage.test.mjs` (Storage-emulátor az `npm test`-ben) és `callable-jogosultsag.test.mjs`. **A Storage-teszt szabályhézagot talált:** létező fájl felülírása átment a `create` szabályon; a `storage.rules` `create` ágai most `resource == null`-t kérnek. **A Storage-szabály deployolva: pilot és prod is (2026-10-07, `--only storage`).** Részletek: `audit/ellenorzes/kor-5.md`.
- **A tanári regisztráció kézi, és a kereskedelmi verzióban így nem működhet.** Ma mindenki
  **diákként** regisztrál (`index.html`), a tanári szerepet egy **admin** adja meg: a
  Felhasználók oldalon a „Tanárrá” gombbal (`szerepBeallitas`), vagy a `szerep.mjs` szkripttel.
  A kereskedelmi verzióban a tanárnak **önállóan kell tudnia tanárként regisztrálni és
  használatba venni a szolgáltatást** (próba/ingyenes csomag, majd előfizetés), anélkül hogy
  az üzemeltető kézzel állítaná át. Közben **tanári jogot diák nem szerezhet magának**
  (hamisítás, visszaélés a kvótával): ehhez kell visszaélés-védelem (pl. e-mail-megerősítés,
  csomaghoz kötött jogosultság, iskolai meghívó/domain, a szerepet kizárólag a szerver állítsa).
  Ez a **D. lépés** része (6. pont), a kvótával és a fizetéssel együtt tervezendő.
- **Az éles kipróbálás (2026-10-02) során javított hibák** (mind a forrásban, tesztekkel; a
  `main`-en, commitok: `f54b466`, `b99f2e5`, `88cd7a8`, `e87d500`):
  - az **egyéni jegyskála mentése** `undefined` mező (`rubrika.skala.sablon`) miatt elhasalt
    (`tests/skala.test.mjs`);
  - a **feladatleírás** (`feladat_leiras`) három részből áll: helyzet, a feladatlapon szereplő
    szöveg (hirdetés, cikk) **összefoglalva**, teendő. Azonos nyelven az utasítás megfogalmazása
    marad, más nyelvre E/2-ben készül. Olvasmányt nem másol (a „szó szerint add vissza” kérés
    Gemini `RECITATION`-hibát okozott). Leveles: `rubrikaPrompt`, kifejtős: `kulcsKeszitesPrompt`;
  - a leveles **javító nézet jegyjavaslatot** mutat a feladat skáláján (élő, a pontokból);
  - az értékelő prompt **„KIMENET NYELVE”** pontja: a `megjegyzes`, `magyarazat`, `erossegek`,
    `fejlesztendo` és `diak_szoveg` mind a kért nyelven készül (korábban a tanári rész magyar maradt
    angol diákszöveg mellett). Ha a tanári rész nyelvét külön kell választani a diákétól, az új
    beállítás;
  - a diáknak szóló szöveg **bekezdésekre tagolva** megy ki (`bekezdesekre`, `functions/kifejtos.js`):
    a prompt üres sort kér, a szerver mentés előtt tagol. A régi, már mentett értékeléseket nem
    javítja.
  - **Deploy-állapot:** mind az öt javítás deployolva a pilotra és a prodra is.
- **Külső audit, 1. kör (2026-10-06) – javítva a forrásban, DEPLOY MÉG NEM TÖRTÉNT (pilot és prod is a régi kóddal fut):**
  a beadás (`beadasok`) hivatkozásait a kliens írja, és nem volt ellenőrizve. (1) A `kep_paths` idegen Storage-útvonalat
  tartalmazhatott, amit a szerver Admin SDK-val letöltött és átírt; (2) a `tanar_id`/`feladat_id` hamisítható volt (idegen
  tanár hagyhatta jóvá, másik osztály feladatát lehetett használni); lezárt feladatra a szabály nem tiltotta a beadást.
  Javítás: `firestore.rules` (`beadasok` create: feladat–osztály–tanár egyezés, `aktiv`, mezőlista), `functions/index.js`
  (`beadasOsszerendeles`: képutak és összerendelés a letöltés előtt; a jóváhagyás csak a feladat tanárának), tesztek:
  `tests/rules.test.mjs`, `tests/functions.test.mjs`. **Deploy:** `firestore:rules` + `functions`, pilotra és prodra is.
  Nyitott (alacsony): a „diákmúlt” a tanári önregisztrációnál csak a jelenlegi tagságot nézi (`audit/ellenorzes/kor-1.md`).
- **Külső audit, 2. kör, A csomag (2026-10-07) – javítva a forrásban, DEPLOY MÉG NEM TÖRTÉNT (pilot és prod is a régi kóddal fut):**
  (1)+(2) a beadás feldolgozása tranzakciós **foglalással** indul (`beadasFoglalas`, `futas_id`): a duplikált trigger-esemény és a
  tanári dupla kattintás nem indít második futást, az elavult futás nem ír felül újabb állapotot, a 10 percnél régebbi `folyamatban`
  állapot (megszakadt futás) újrafuttatható; (3) a leveles pontozás a tanár rubrikájához kötött (`szempontokTisztitas`: ismert
  kulcsok, a maximum a rubrikából, a pont 0..max), a jóváhagyás a már mentett AI-adatot is ide szorítja; (5) hibás AI-válasznál is
  naplózódik a tokenhasználat; a beadás képeinek összmérete a letöltés előtt korlátozott (14 MB). **Deploy:** csak `functions`,
  pilotra és prodra is. Nyitott: a 2. kör [4] pontja (több beadás ugyanarra a feladatra – determinisztikus beadás-azonosító, kliens
  + szabály + hosting), a prompt injection pilotos kipróbálása, az osztályelemzés adatforrása leveles feladatnál (termékdöntés).
  Lásd `audit/ellenorzes/kor-2.md`.
- **Külső audit, 2. kör, B csomag (2026-10-07) – javítva a forrásban, DEPLOY MÉG NEM TÖRTÉNT (pilot és prod is a régi kóddal fut):**
  a beadás azonosítója kötött: `<feladat_id>_<diak_uid>` (`firestore.rules`, `public/beadas.html`), így egy diák egy feladatra csak
  egyszer adhat be (a második létrehozás elhasal). A régi, véletlen azonosítójú beadások érintetlenek (egy ilyen diák még egy új
  azonosítójú beadást létrehozhat). **Deploy-sorrend: a `firestore:rules` és a `hosting` EGYÜTT megy ki** (a régi, gyorsítótárazott
  kliens véletlen azonosítóval próbálna beadni, amit az új szabály elutasít, amíg a service worker frissül). Pilot: `node scripts/deploy.mjs
  pilot --only hosting,firestore:rules`; prod: címkés kiadás.
- **Külső audit, 3. kör, C csomag (2026-10-07) – javítva a forrásban, DEPLOY MÉG NEM TÖRTÉNT (pilot és prod is a régi kóddal fut):**
  (1) **tárolt XSS**: a tanár által írt `rubrika.min_szo/max_szo` escape nélkül került a diák feladatlistájába (`diak.html`) – most
  `esc()` védi, és a szabály csak számot/`null`-t enged; (+) a **feladatlap URL-je** nem ellenőrzött sémájú volt (`javascript:` a diák
  linkjében) – a kliens csak `https` Storage-URL-t renderel (`public/js/biztonsag.js`), a szabály a `feladatlap` mezőt típusozza (a tanár
  saját `feladatlapok/<uid>/` útja + `firebasestorage.googleapis.com` URL); (5) a feladatlap cseréje szerkesztéskor mostantól mentődik
  (szabály + kliens); (4) feltöltés alatt a képlista zárolt és másolatból dolgozik (nem maradhat ki oldal); (3) a javítóablak
  kérésazonosítót használ (lassú korábbi lekérés nem írja felül az újabbat); (6) a PWA-regisztráció a load után is elindul.
  **Deploy:** `hosting` + `firestore:rules`, pilotra és prodra is (a B csomag deployával együtt javasolt, egy kiadásban).
  Nyitott: a 3. kör [2] (késő AI-kulcs másik feladatlaphoz, tanári űrlap) és [7] (guard-üzenetek, 404 és offline lap kétnyelvűsége);
  opcionális: Content-Security-Policy fejléc (`firebase.json`; inline szkriptek miatt óvatosan). Lásd `audit/ellenorzes/kor-3.md`.
- **Külső audit, 4. kör, D csomag (2026-10-07) – javítva a forrásban; a build/deploy eszközök és a workflow-k változtak, élő rendszer nem érintett:**
  (1) a build a környezetet a `WR_ENV` mellett a Firebase CLI által a predeploy hooknak átadott célprojektből (`GCLOUD_PROJECT`) is
  veszi, és az ellentmondást megtagadja – egy közvetlen `firebase deploy --project prod` sem épülhet pilot konfiggal (és fordítva);
  (2) a konfig fájlja a kért környezethez és a `.firebaserc` szerinti projekthez kötött (a `build.mjs` és a `deploy.mjs` is ellenőrzi:
  egy átmásolt/felcserélt `config/prod.json` nem mehet ki); a `deploy.mjs` elutasítja a `--project/-P/--config/--token/--account`
  kapcsolót és a shell-metakaraktereket tartalmazó paramétert; a workflow-k a Firebase CLI **15.17.0** verzióját telepítik.
  **Teendő a tulajdonosra (prod IAM, a `writerev2` projektben):** a Workload Identity provider feltételét szűkíteni kell a `prod`
  environmentre – a javítás a `docs/ci-cd.md` receptjében van, de a már létező providert át kell állítani:
  `gcloud iam workload-identity-pools providers update-oidc github --project writerev2 --location=global --workload-identity-pool=github
  --attribute-condition="assertion.repository=='mistagee83/writingreview' && assertion.sub=='repo:mistagee83/writingreview:environment:prod'"`
  (az első címkés kiadás igazolja, hogy a deploy továbbra is átmegy; hiba esetén a feltétel visszaállítható). A `prod` GitHub environmentre
  a „Required reviewers” beállítása továbbra is a tulajdonosra vár (v1.1.0 jóváhagyás nélkül ment ki). Nyitott: a régi címke újrafuttatása
  (rollback) szándékos-e; a GitHub Actions action-ök commit SHA-ra rögzítése; a Storage CORS tényleges alkalmazása (`cors.prod.json`).
  Lásd `audit/ellenorzes/kor-4.md`.
- **Munkaszabály** (a `CLAUDE.md`-ben): hibajavításnál mindig meg kell mondani, melyik környezet
  fut még a régi kóddal, és a párhuzamos kódutat (leveles/kifejtős) is meg kell nézni.
- **A prod ellenőrzése kész** (2026-10-05). A teljes kör végig lett próbálva. Ellenőrizve: a
  **Storage-bucket** EU-ban van (`europe-central2`), a **Storage CORS** csak a két prod címet engedi
  (`cors.prod.json`; a pilot `cors.json`-ja `*`), a Firestore-on **pont-időbeli visszaállítás** és
  **törlésvédelem** be van kapcsolva, **napi mentés** fut 14 napos megőrzéssel, a **költségkeret és
  riasztás** beállítva (a tulajdonos állítása, a konzolon).
- **Számlázás:** a prod költségei egy számlán vannak: **„Writing review_commercial”**
  (`01C3E4-FF8451-46A92E`) alatt a `writerev2` (Firebase) és a `gen-lang-client-0529329642`
  („Writing-review”, **ebben van a Gemini API-kulcs**, az AI-hívások költsége ide megy). A pilot
  (`writingreview-41e59`) a „Firebase Payment” számlán van (`01509C-259013-0B3D6E`). A Gemini
  költsége annak a projektnek a számláján jelenik meg, amelyben a kulcs létrejött, nem a
  Firebase-projekten.
- **Firestore-hely a prodban:** a projekt először véletlenül az USA-ban (`nam5`) kapta az
  `(default)` adatbázist; azt töröltük és `eur3`-mal újra létrehoztuk, **amíg üres volt**. (Egy
  korábbi, `writerev2` nevű üres adatbázist is töröltünk.) Ha új projektet hozol létre, a
  Firestore és a Storage **helyét** jól válaszd: utólag nem módosítható.
- **Claude (az MI-asszisztens) a prod-deployt nem futtathatja** (az engedély-rendszer megállítja):
  a `node scripts/deploy.mjs prod ...` parancsokat a tulajdonos futtatja a saját terminálján.
  Csak olvasó prod-parancsok (pl. `firebase functions:list --project prod`) mennek.
- **A prod első deployán átmeneti hiba volt** (409 bucket-létrehozás, 500 Cloud Run): az újrafuttatás
  megoldotta, nem a kód hibája. Új projektnél érdemes ezzel számolni.
- **A `firebase-functions` csomag régi** (`^5`): a CLI minden deploynál figyelmeztet. Frissítés
  breaking change-ekkel jár, külön feladat.
- A prod konténerkép-tisztítási szabálya 1 nap (a deploy kérdezte), tehát a régi képek törlődnek.
- **Emulátoros tesztek:** a másik gépen, ahol a kétnyelvűségi munka folyt, a Firestore-emulátor
  **nem indult el** (`Firestore Emulator has exited with code 1`; gyanú: túl új Java – Java 26).
  **Java 21-gyel elindul**, és a teljes készlet (341 teszt) lefutott a jegyskála-munka után
  (`cd tests && npm test`, most 349 teszt). Ha nálad nem indul, használj Java 17/21-et. Windowson a
  JAVA_HOME/PATH-ot a Temurin 21 mappájára kell állítani a futtatás idejére.
- **A jegy-elküldés** (`visszajelzesJovahagyas`) emulátoros tesztet kapott (`tests/functions.test.mjs`,
  a logika `jovahagyasLogika`-ként kiemelve): skála betöltése, jegy ellenőrzése, tárolás, jogosultság, státusz.
- **A jegyskála-űrlap és a javító nézet** éles kipróbálása megtörtént (egyéni skála mentése, jegyjavaslat
  a leveles és a kifejtős javításnál).
- **A mentett rubrika-sablonok nem hordozzák a jegyskálát**, és a skála alapértéke (az utoljára
  használt) csak böngészőnként van meg, nem a tanár fiókjához kötve. A GPA-skála nincs.
- **A bemutató (`tura-demo.js`) javító nézete** továbbra is fix 1–5 jegyeket mutat.
- **Éles átkattintás megtörtént** (2026-10-02, pilot és prod, magyar és angol vonal, valódi Gemini-
  híváson). Nyitva: az angol visszajelzés minőségének értékelése nagyobb mintán, nem magyar kézírás.
- A `docs/` PDF-je (`WritingReview_mukodesi_leiras.pdf`) elavult és nincs a repóban.
- A `beadas.hiba` (hibaállapot szövege) technikai, magyar/angol keverék; az AI hibakategóriái
  a javító nézetben nyers kóddal látszanak; a „Névtelen” alapnév magyar adat a profilban.
- A feladat adatában a kódszavak magyarok (`angol`, `esszé`, `5-6. évfolyam`…); a megjelenítés
  fordít. Bővítéskor a kliens és a szerver listáját is át kell írni.

## 5/c. Adatvédelmi előkészítés (2026-10-10)

- **Google Fonts helyi kiszolgálása – kód kész, a `main`-en lesz; deploy még NINCS (pilot: hosting; prod: címkés kiadás).** A Syne és a DM Sans
  változó betűtípusok a `public/css/fonts/`-ban (latin + latin-ext a magyar ő/ű miatt, 6 fájl, ~165 kB), az `@font-face` az `app.css`-ben;
  a lapokból kikerültek a `fonts.googleapis.com` hivatkozások. Teszt: `tests/betutipusok.test.mjs` (nincs külső betűtípus, a fájlok léteznek).
  Az `offline.html` rendszer-betűtípusra esik vissza (offline úgysem tölt be más). **Következő hasonló kérdés:** a Firebase SDK-t a lapok a
  Google CDN-jéről (`www.gstatic.com`) töltik be (`public/js/firebase-config.js`) – ez szintén kiadja a látogató IP-címét; helyi kiszolgálás
  nagyobb, külön feladat (a böngészős modul-importok miatt).
- **Kérdéslista az adatvédelmi jogásznak:** `adatvedelmi-kerdesek.md` (a Gmail-piszkozat ugyanez). Nincs még fiók-/adattörlési funkció és
  megőrzési idő: a jogász válasza alapján kell megépíteni.

## 5/d. Beírt dolgozat (leveles mód) és írás közbeni jelzések (2026-10-10) – kód kész, **még NINCS deployolva**

- A tanár feladatonként állítja (`rubrika.beadasi_mod`: foto | szoveg | mindketto; alap foto, a régi feladatok változatlanok); csak
  fogalmazás-feladatnál. Beírt beadásnál nincs átírás és nincs kép: a diák szövege az átirat, csak az értékelés fut. Két tényjelzés a tanárnak
  (az ablak elhagyása, beillesztés; a beillesztett részek sárgával kiemelve); a diák előre látja őket. Nem MI-detektor, nem bizonyíték.
  Részletek: `mukodesi-leiras.md` 5.2, `adatmodell.md`.
- **Fájlok:** `public/js/iras-jelzes.js` (jelzések), `public/beadas.html` (diák), `public/feladatok.html` (tanári választó), `public/javitas.html`
  (jelzések + kiemelt szöveg), `firestore.rules` (új alakú beadás, `beadasiMod`, `jelzesekOk`), `functions/index.js` (`beadasiMod`,
  `beadasOsszerendeles`, átírás átugrása, prompt-fejléc). Tesztek: `iras-jelzes`, `beirt-beadas` (tiszta), `beirt-beadas-adatbazis` (emulátor),
  `rules` (emulátor; új esetek a beírt beadásra).
- **Deploy-hatás:** új Firestore-szabály (**`firestore:rules` kell**), módosított függvények, új hosting. Pilot: `node scripts/deploy.mjs pilot
  --only hosting,functions,firestore:rules`; prod: címkés kiadás. A régi feladatok és beadások viselkedése nem változik.
- **Jogi kérdés:** a kiskorúak viselkedésének megfigyelése (17. kérdés az `adatvedelmi-kerdesek.md`-ben) – a jogász válaszáig a prodon óvatosan.
- **Nincs meg (tudatosan):** kifejtős (kérdésenkénti) beírt mód; a beírt dolgozat szerkesztése beadás után; a jelzések küszöbeinek állíthatósága.

## 5/e. Stripe-fizetés (2026-10-10) – **a prodon él TESZTMÓDBAN (v1.6.1)**, a tesztfizetés végigment (Checkout → webhook → csomag `alap`)

- Checkout + Customer Portal + webhook; a csomagot a szerver állítja (`ingyenes` ↔ `alap`, havi 150 egység). Csak a prodon, és csak ha a `functions/.env.prod`-ban
  a `FIZETES_AR_ALAP` ki van töltve. Beállítás, kipróbálás és élesítés előtti lista: **`stripe.md`**.
- **Állapot (2026-10-10):** a titkok (teszt) beállítva a prodon, a webhook (`creative-breeze`, `stripeWebhook`, 4 esemény) a Stripe tesztmódjában létrehozva, az `FIZETES_AR_ALAP` a
  teszt `price_...`. Tesztfizetés teszt-kártyával: a csomag `alap`-ra váltott. **Hátra:** az éles módra váltás (éles termék/ár, portál, webhook, `sk_live` és éles `whsec` a prodra,
  az éles `price_...` a `.env.prod`-ba, kiadás, kis összegű próbafizetés visszatérítéssel); a számlázz.hu-bekötés; áfa; jogi dokumentumok; a nagyobb (500-as) csomag.
- **Tanulság a deploynál:** az új titkokhoz a futtató szolgáltatásfióknak (`<projektszám>-compute@developer.gserviceaccount.com`) `roles/secretmanager.secretAccessor` kell az adott titkon,
  és a CI-fióknak (`github-deploy`) nincs joga ezt beállítani: kézzel kell megadni (`gcloud secrets add-iam-policy-binding ...`). Új titok után a függvényeket újra kell deployolni.
- **Deploy-hatás (javítva 2026-10-11):** a Stripe-titkokat (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`) a kód már csak bekapcsolt fizetésnél (prod + ár) deklarálja,
  így a **pilot deployához nem kell őket létrehozni** (a fizetési függvények a pilotban `fizetes_ki`-vel válaszolnak). Teszt: `tests/szamlazz.test.mjs`. A javítás még nincs commitolva.
- **Nem kész:** a **számlázz.hu** (NAV-s számla) automatikus kiállítása a befizetésekről; az áfa/Stripe Tax a könyvelői válasz után; a jogi dokumentumok. Ezek nélkül éles fizetés nem indítható.

## 5/e-2. Számlázz.hu-bekötés és kézi számlázás (2026-10-11) – **a prodon él a `v1.15.1`-gyel (kézi számlázás); az Agent KI VAN KAPCSOLVA**

- A Stripe `invoice.paid` eseményéből automatikus számla (alanyi adómentes; tesztmódban díjbekérő). Részletek, beállítás, nyitott pontok: **`docs/szamlazz.md`**. Teszt: `tests/szamlazz.test.mjs` (emulátor nélkül).
- **Bekapcsolás előtt:** Agent-kulcs titokként, az `invoice.paid` hozzáadása a Stripe webhookhoz, `SZAMLAZZ=igen` az `.env.prod`-ban, majd kiadás. Az EUR-árfolyam kezelését tesztmódban (díjbekérővel) ki kell próbálni.
- **Állapot:** a `v1.15.1` kiment a prodra, az `invoice.paid` esemény a Stripe tesztmódú (sandbox) webhookján (`creative-breeze`) be van állítva, és a tesztfizetés megjelent a „🧾 Számlázandók” listán (a tulajdonos kipróbálta). **Az éles módra váltáskor az éles webhookon is be kell pipálni az `invoice.paid`-et** (öt esemény).
- **Tanulság:** a Firebase CLI deploynál MINDEN deklarált titkot megkövetel, akkor is, ha nincs függvényhez kötve: a `v1.15.0` ezen bukott (`SZAMLAZZ_AGENT_KULCS`). Új titkot csak feltételesen deklarálj (lásd `index.js`), vagy előbb hozd létre minden projektben; teszt: `tests/szamlazz.test.mjs`.
- **Agent-döntés:** a számlázz.hu Számla Agent #free csomaggal is használható, de külön díjas (1–50 bizonylat/hó: 2690 Ft + áfa/hó, utólag); tesztelni teszt fiókban kell (éles fiókban díjköteles, leállíthatja az automatikus számlázást), ezért a kód a Stripe tesztmódú befizetést kihagyja. Bekötés kb. havi 50 számla fölött érdemes.
- **Kézi számlázás (kész, ez az első lépés):** admin oldal „🧾 Számlázandók” (`szamlazando.html`): az `invoice.paid` befizetések listája vevői adatokkal, számlaszám-jelöléssel és CSV-vel. **Deploy-hatás:** hosting + functions (új callable-ök: `szamlazandoLista`, `szamlaJeloles`; módosított `stripeWebhook`); a Stripe webhookhoz fel kell venni az `invoice.paid` eseményt. A prod a régi kódon fut, amíg nincs kiadás.
- A pilotra nem hat (a titok csak bekapcsolt számlázásnál kötődik, ezért a pilot deployához nem kell).

## 5/f. Fejlődés az idő mentén és csomaghoz kötött funkciók (2026-10-10) – kód kész, **még NINCS deployolva és commitolva**

- **Csomag-szintek (prod; a pilotban nincs kvóta, ott minden funkció mindenkinek elérhető):** Ingyenes = javítás és jóváhagyás egyszeri kerettel; **Alap** = + **osztályszintű
  elemzés** (`feladatElemzes`); **Profi** = + **fejlődés-követés** (Diákok menü). A `korlatlan` mindkettőt kapja. A tábla egy helyen: `functions/kvota.js` → `FUNKCIOK`
  (új csomaghoz kötött funkció = egy sor + egy zár). A zár **szerveroldali** (`funkcioEngedett`, `fejlodesKapu`, `osztalyElemzesKapu` a `functions/index.js`-ben); a felület csak a barátságos kártyát adja
  a szerver hibakódja (`csomag_profi_kell`, `csomag_alap_kell`) alapján. Az ismeretlen csomag/funkció zárt.
- **Fejlődés-követés (Diákok menü, `public/diakok.html`):** osztály kiválasztása → diáklista (jóváhagyott beadások, utolsó eredmény, trend) → diákonként két grafikon
  (pontszázalék-vonal; hibák kategóriánként, halmozott oszlop) + ismétlődő hibatípusok (legalább két feladatban). **A pont a tanár által jóváhagyott** (`ertekeles/tanari.szazalek`,
  csak `statusz: elkuldve`), **a hibák az AI-értékelésből** (`ertekeles/ai.hibak[]`; a tanári oldalon nincs hibalista). Szerver: `functions/fejlodes.js` (tiszta számtan),
  callable-ök: `fejlodesLista`, `fejlodesDiak` (osztály-tulajdonos és `tanar_id` ellenőrzéssel). Grafikon: `public/js/fejlodes-grafikon.js` (dataviz-szabályok, validált paletta,
  tooltip hoverre és fókuszra, összecsukható adattáblázat). Az oldal csak világos módú; a sötét tokenek (`:root[data-theme="dark"] .viz-root`) előkészítve.
- **Osztályszintű elemzés az Alapba került:** az ingyenes tanár `csomag_alap_kell` hibát kap, az `elemzes.html` az „Az Alap csomagtól elérhető” kártyát mutatja. **A korábban,
  ingyenesen generált, mentett elemzések (`feladatok/*/elemzes/osszegzes`) továbbra is olvashatók** (a tanár közvetlenül olvassa a szabályok szerint); újat már nem tud készíteni.
- **Csomag-panel (`tanar.html`):** a csomagok tartalma (kiemelve a tiéd), új „Diákok fejlődése” modul-kártya; a szövegekben nincs beégetett szám vagy ár.
- **Tesztek:** `tests/fejlodes.test.mjs` (emulátor nélkül, hamis Firestore-ral: számtan, zárak, tulajdonos-ellenőrzés, a `feladatElemzes` zárjának sorrendje, szótárak),
  `callable-jogosultsag` (új callable-ök), `i18n`, `fejlec`. Emulátoros teszt ehhez nem készült; a Firestore-lekérdezések (`osztaly_id`/`diak_id` + `statusz`, csak egyenlőség) összetett indexet
  nem igényelnek, de **élesben (a prodon) az első használatkor érdemes megnézni, nem kér-e indexet a konzol.**
- **Nem próbálva böngészőben valódi adattal** (belépés és Firestore kell hozzá): a grafikon kitalált adattal ellenőrizve (asztali és telefonos szélesség), az oldalak maguk nem.
- **Teljesítmény:** a lista beadásonként 2–3 olvasást végez (tanári + AI-értékelés + feladatcím gyorsítótárral). Nagy osztályoknál később érdemes előre számolt összesítőt tárolni.
- **Jogi megjegyzés (fontos):** a fejlődés-követés a diák adatát **hosszabb ideig, több feladaton át** követi és összesíti: ez a megőrzési időt és az adatvédelmi jogász válaszát érinti
  (új, 18. kérdés az `adatvedelmi-kerdesek.md`-ben). A funkció nem épít új adatot (a meglévő jóváhagyott beadásokból számol), de a megőrzési idő/törlés jövőbeli megépítésekor ezt is figyelembe kell venni.
- **Még hátra a leirat szerint:** (a C) landing kész, 5/h). Osztályszintű, több feladatot átfogó hibaalakulás (a leirat A) pont második fele) még nincs.

## 5/g. Színválasztó a tanári felületen (B, 2026-10-10) – kód kész és commitolva, **még NINCS deployolva**

- **Mit tud:** hat fix, kontraszt-ellenőrzött színtéma (narancs = alap, kék, zöld, lila, bordó, pala). **A téma az EGÉSZ felületet színezi:** az oldal háttere, az oldalsáv és a felső sáv színt vált (a felső sáv sötét marad,
  a téma sötét árnyalatában), az akcentus (aktív menü, kiemelések) is követi. **A háttéren a téma motívumai tapétaként ismétlődnek** (200x200-as csempe, a motívum négyszer, eltérő méretben és dőléssel; a vonalszín a háttérnél
  alig sötétebb: 1,08–1,35:1, így látszik, de a szöveg a mintán is olvasható). Az alapszín (narancs) a megszokott sima háttér, tapéta nélkül. A diák felület kék és sima marad (`body.theme-diak`; a téma a `<html data-tema>`-n van,
  a body saját akcentusa és `background-image: none` felülírja).
- **A választó:** lenyíló menü a **felső sáv jobb oldalán, minden tanári oldalon** (`public/js/tema-menu.js`; a `guard.js` tölti be tanári szerepnél, dinamikus importtal). Billentyűzettel kezelhető (nyílbillentyűk, Esc, Home/End), a hibaüzenet
  (pl. ingyenes csomag: „az Alap csomagtól”) a menüben jelenik meg, a téma csak sikeres mentés után vált. Telefonon a gomb kompakt (csak a minta); a felső sáv 360 px-en is befér. A telefon állapotsorának színe (`theme-color`) követi a felső sávot.
  *(Az első változat a főoldalon egy panelben volt, és csak az akcentust meg egy fejléc-képet váltotta: ez megszűnt.)*
- **Csomag:** az **Alap**tól; a narancsra (alapszín) visszaállás mindenkinek szabad. Zár: `temaBeallitas` callable (`functions/index.js`, `szinvalasztasKapu`, `kvota.FUNKCIOK.szinvalasztas`), hibakód `szinvalasztas_alap_kell`.
- **Tárolás:** `felhasznalok/{uid}.tema` (csak a szerver írja; a szabályok már most tiltják a klienstől: `csakEzekValtoznak([nev, tura_*])`); az alapszín a mező hiánya (törlés). A `guard.js` a profilból állítja be a tanári oldalakon,
  a `localStorage` (`wr_tema`) csak a villanásmentes betöltést adja (`js/tema-korai.js`, blokkoló szkript a tanári oldalak `<head>`-jében).
- **Fájlok:** `functions/tema.js` (névlista), `public/js/tema.js`, `public/js/tema-korai.js`, `public/js/tema-menu.js` (a lenyíló), `public/css/app.css` (paletták, tapéta, menü; a generátor szkript nem része a repónak, a CSS-blokk a „Színtémák” megjegyzéstől a fájl végéig),
  `public/js/guard.js`. **A névlista négy helyen él** (`functions/tema.js`, `js/tema.js`, `js/tema-korai.js`, a CSS): `tests/tema.test.mjs` az egyezést, a kontrasztokat (akcentus >= 4,5:1; a halvány szöveg a háttéren és a mintán; a minta 1,08–1,35:1) és a zárat védi.
  Új téma = mind a négy hely + két szótári név + a motívum és a háttér-/sáv-színek a CSS-ben.
- **A szín az előfizetéssel jár:** ha a csomag lejjebb megy, a téma visszaáll az alapszínre (`temaElveszik`, `functions/index.js`). Két helyen: a **Stripe-webhooknál**, amikor a csomag tényleg változik
  (a hó közben lemondott előfizetés a **forduló végén**, a `customer.subscription.deleted` eseménynél szűnik meg, addig a szín marad; Profi → Alap nem vesz el semmit), és az **admin csomagbeállításnál** (alapcsomagra állításkor).
  Az admin által adott csomagot a Stripe nem bántja, így a színt sem. Pilotban (nincs kvóta) semmi nem vesz el. Az alapszínre bárki bármikor visszaállhat. A funkció nem hoz új adatot, csak egy mezőt a profilban.
  **Régi állapot:** a javítás előtt (a commit `36a7255`) a lemondás nem állította vissza a témát; mivel a színválasztó még nem volt kiadva, élesben ilyen adat nem keletkezett.
- **Nem próbálva valódi belépéssel:** a paletták, a tapéta, a menü és a választó kitalált, a tanári elrendezést tükröző oldalon ellenőrizve (böngésző, asztali, 375 és 360 px), a mentés hamis Firestore-ral tesztelve.
- **Tanulság:** a service worker a fejlesztői előnézetben a régi CSS-t szolgálja ki; ha a stílus nem frissül, a tab service workerét és a gyorsítótárát törölni kell.

## 5/h. Nyitóoldal tanároknak (C, 2026-10-10) – kód kész és commitolva, **még NINCS deployolva**

- **Szerkezet:** a gyökér (`index.html`) mostantól az **értékesítő nyitóoldal**; a korábbi belépő/regisztrációs oldal **`belepes.html`** lett (`guard.js` `BELEPO_OLDAL`, 404, a PWA `start_url` is
  `/belepes.html`, így a telepített app belépve egyből a főoldalra visz). A nyitóoldal **statikus**: nincs Firebase-betöltés, nincs külső kérés, nincs bejelentkezés-ellenőrzés; a már belépett
  felhasználót a `belepes.html` irányítja át. A `belepes.html#regisztracio` a regisztrációs fület, a `belepes.html#tanar` a tanári regisztrációt előválasztva nyitja.
- **Üzenet (a tulajdonos kérése, 2026-10-10; ehhez tarts):** az érték **nem az időmegtakarítás** („ne a lustaság legyen a hívószó”), hanem hogy a jó tanár **még jobb lehet**: minden diáknak **személyre szabott,
  adatokra épülő, fejlesztő visszajelzés**; a hibák adataiból **célzott fejlesztés** és az AI segít **tervezni** (osztályelemzés, gyakorló feladatokat generáló prompt); a tanár **látja, mit írt a diák** (átirat), nem a kézírást bogozza.
  A termék **nem csak nyelvtanároknak** szól, ezért nincs „nyelvtanároknak” előcím. Angolul az AI **grades**, a menü „**Grading queue**”, „sign in/out”. Memória: `landing-uzenet-pozicionalas`.
- **Tartalom:** hero (főcím: „Személyre szabott visszajelzés minden diáknak.”; az ábra CSS-ből, nem képernyőkép, a teljes folyamatot mutatja: **három dolgozatdarab kézírása → AI-javítás (pontszámokkal) → osztályelemzés
  (pl. „past simple: kérdő alak 2/3”) → a gyakorló feladatokat generáló prompt**), három lépés, hat funkció (személyre szabott, adatokra épülő, látod, amit írt, tervezés a mintázatokból, te döntesz, a te szempontjaid), csomagok, GYIK,
  záró felhívás. Magyar és angol (`landing.*` kulcsok). Fájlok: `public/index.html`, `public/css/landing.css`, `public/belepes.html`.
- **Környezet-függés (`data-csak`):** a **csomagok, árak és a keretes GYIK-kérdések csak ott látszanak, ahol a fizetés él** (prod, beállított Stripe-ár); a **regisztrációs gombok csak ott, ahol az önkiszolgáló
  tanári regisztráció be van kapcsolva**. A pilotban (nincs kvóta/fizetés) az oldal árak nélkül, csak „Belépés” gombbal jelenik meg.
- **Az árak és keretek EGY forrásból jönnek:** az ár szövege a `functions/.env.<alias>` (`FIZETES_AR_SZOVEG`, `FIZETES_AR_PROFI_SZOVEG`: ugyanaz, amit a csomag-panel mutat), a keretek a `functions/kvota.js`-ből.
  A build (`scripts/kornyezet-config.mjs` `csomagAdatok`) írja be a `dist/js/kornyezet.js`-be (`FIZETES`, `ARAK`, `KERETEK`); a `public/js/kornyezet.js` a pilot (fizetés nélküli) alapértéket hordozza. **Ár- vagy keretváltáskor
  csak az `.env.prod`-ot / a `kvota.js`-t kell módosítani, és újra kell buildelni/deployolni.** (A „7 EUR / hó” szövegből az összeget vesszük, az időszak felirata a felület nyelvén jelenik meg.)
- **Jogi kikötések (tudatosak):** az oldal **nem állít semmit** a kiskorúakról, az EU-s feldolgozásról, az adatkezelésről vagy megfelelésről (`tests/landing.test.mjs` tiltott-kifejezés ellenőrzése), és **nincs rajta jogi
  hivatkozás, mert a felhasználási feltételek és az adatkezelési tájékoztató még nem léteznek.** Ezek elkészültekor a láblécbe kerülnek (TODO a `index.html`-ben), és a Stripe-nak is kellenek. **Piszkozatok: `docs/jogi/` (5/i).** Éles, nyilvános reklámozás előtt pótolandó.
- **Tesztek:** `tests/landing.test.mjs` (kulcsok, ár-forrás, tiltott állítások, hivatkozások, a `belepes.html` új helye), `i18n`/`pwa`/`tema` frissítve. **Böngészőben ellenőrizve** (asztali, telefonos szélesség, magyar/angol, prod és pilot build);
  belépéssel és valódi Firebase-szel nem.
- **Hatás a meglévő felhasználókra:** a korábbi könyvjelző (`/`) a nyitóoldalra visz, onnan a „Belépés” gomb; a már telepített app a régi `start_url`-t (`/`) őrzi, ott a nyitóoldal látszik, és a „Belépés” gomb belépett
  felhasználónál azonnal átirányít. **Hosting-változás, nem kell hozzá functions-deploy.**

## 5/i. Jogi dokumentumok – piszkozatok (2026-10-10), **nem publikálhatók jogász nélkül**

- **`docs/jogi/`**: `felhasznalasi-feltetelek.hu.md` (ÁSZF), `adatkezelesi-tajekoztato.hu.md`, `README.md` (jelölések, munkahipotézisek, a három legfontosabb nyitott pont). Magyarul; angol változat szándékosan még nincs (előbb a jogi átnézés).
- A szövegek a **tényleges működést** írják le (adatkör, helyek, szolgáltatók, MI-feldolgozás, mentés, sütik), és négy jelölést használnak: `[KITÖLTENDŐ]` (a tulajdonos adata: név, cím, adószám, e-mail, áfa-státusz),
  `[JOGÁSZ]` (jogi döntés), `[ELLENŐRIZNI]` (ténykérdés közzététel előtt), `[NINCS MEGÉPÍTVE]` (a szöveg olyat ígérne, ami a kódban még nincs).
- **Nincs megépítve, és a jogi szövegek feltételezik/ígérik:** automatikus megőrzési idő és törlés, önkiszolgáló fiók- és adattörlés (addig kérésre, kézzel), az „elfogadom” jelölőnégyzet naplózott időponttal a regisztrációnál,
  automatikus számlakiállítás (számlázz.hu), adatfeldolgozói megállapodás-sablon tanároknak/iskoláknak.
- **Blokkoló nyitott pontok:** a Google korhatár-kikötése (kiskorú diákok), a szerepek és a jogalap a diákok adataira, a megőrzési idő. Éles kiskorú-használat előtt ezek kellenek.
- **Következő lépés a jóváhagyás után:** két oldal (`feltetelek.html`, `adatkezeles.html`) a nyitóoldal stílusában, kétnyelvűen; lábléc-linkek (TODO az `index.html`-ben); a `tests/landing.test.mjs` tiltott-kifejezés listájának igazítása; a Stripe-fiókban a feltételek linkje.

## 5/b. BLOKKOLÓ: a Google korhatár-kikötése (2026-10-09)

A Gemini API és a Google Cloud generatív AI feltételei is tiltják, hogy az AI-t olyan alkalmazás részeként használjuk, ami „likely to be
accessed by individuals under 18” – szinttől függetlenül. A diákjaink kiskorúak. **Éles kiskorú használat előtt jogi tisztázás kell**
(részletek, forrás-linkek és kezelési lehetőségek: `kornyezetek-terv.md` 5.2). Az EU-s feldolgozás ettől külön kérdés: a Gemini API-nál nincs
EU-garancia, a Cloud-oldali platformon (a Vertex AI új neve) van EU-végpont.

## 6. Javasolt következő lépések (sorrendben)

1. *(A prod ellenőrző listája lezárva, a költségkeret is.)*
2. **Éles használat figyelése:** a bekezdés-tagolás, az angol vonal visszajelzése valódi
   diákmunkával; a nem magyar kézírás pontossága.
3. ~~**C. lépés – CI/CD**~~ **kész** (2026-10-05): `ci.yml` (tesztek PR-on és `main`-en, emulátorral),
   `prod.yml` (címkére, jóváhagyással, `main`-ről); az első kiadás a `v1.0.0` volt, sikeres. A pilot
   szándékosan kézi deploy marad. Beállítás és kiadás: [`ci-cd.md`](ci-cd.md).
4. **D. lépés – kereskedelmi funkciók** (`kornyezetek-terv.md` 5.): **önkiszolgáló tanári
   regisztráció** (a kézi szerepátállítás helyett, lásd 5.), kvóta és csomagok, fizetés,
   jogi dokumentumok, **EU-s AI-feldolgozás** (a Gemini API helyett regionális végpont?),
   egyéni domain. **Éles gyerekadat előtt az adatvédelmi kérdéseket tisztázni kell.**
5. **A jegyskála hátralévő része:** GPA, a rubrika-sablon skálája, a tanári fiókhoz kötött
   alapérték (5. pont); a bemutató javító nézete.
6. **A fennmaradó fordítási rések** (5. pont), az angol visszajelzés minőségének ellenőrzése
   valódi diákmunkával, a nem magyar kézírás pontossága.
7. A működési leírás PDF-jének újragenerálása, ha az átadáshoz kell.

## 7. Munkamódszer, amit érdemes megtartani

- **Commitot és deployt csak kérésre**; a deploy előtt egyeztetés (éles projekt, a kollégák
  használják).
- Nagyobb módosítás után: **az összes teszt, a `node scripts/build.mjs`**, és ha a felületet
  érinti, **a lap futtatása Node-ban kitalált adatokkal vagy böngészőben** – a szintaxis- és
  kulcsteszt nem fog meg mindent (pl. rossz idézőjelezés egy sztringben, hibás sablon).
- Python-szkriptekkel végzett tömeges szövegcsere esetén vigyázz a `\b` jelre: sima
  sztringben visszatérő karakterré (backspace) alakul – reguláris kifejezéseknél nyers
  sztringet (`r"..."`) használj.
- A repo CRLF/LF vegyes; a Git figyelmeztet, de ez ártalmatlan.
## Érettségi feladattár (2026-11-25 terv;