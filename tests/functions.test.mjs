// ══════════════════════════════════════════════════════
// Cloud Functions – tranzakciós logika tesztek
//
// A Gemini-hívást NEM teszteli (az külső szolgáltatás); azt a részt
// a séma és a prompt-sablon fedi. Itt a jóváhagyás, a tanári regisztráció,
// a feladatlink és a feldolgozás-foglalás van ellenőrizve, valódi
// Firestore emulátor ellen.
//
// Futtatás a tests/ könyvtárból: npm test
// ══════════════════════════════════════════════════════

import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

process.env.FIRESTORE_EMULATOR_HOST ||= "127.0.0.1:8080";
// SZÁNDÉKOSAN más projekt-azonosító, mint a rules.test.mjs-ben: az
// ottani clearFirestore() különben kitörölné az itteni adatokat.
process.env.GCLOUD_PROJECT = "wr-functions-teszt";
process.env.GEMINI_API_KEY = "teszt-kulcs";

// A require-t a functions/ könyvtárhoz kötjük, hogy a firebase-admin
// a functions/node_modules-ból oldódjon fel, normál csomag-feloldással.
const require = createRequire(new URL("../functions/package.json", import.meta.url));

let firestore, logika;

before(async () => {
  const fs = require("firebase-admin/firestore");

  // A functions/index.js maga is meghívja az initializeApp()-ot.
  logika = require("./index.js")._teszt;

  firestore = fs.getFirestore();
});

after(async () => {
  await firestore?.terminate();
});

async function torolMindent() {
  for (const koll of ["felhasznalok", "ai_hasznalat", "feladatok", "linkek", "beadasok"]) {
    const snap = await firestore.collection(koll).get();
    await Promise.all(snap.docs.map((d) => d.ref.delete()));
  }
}

beforeEach(async () => {
  await torolMindent();
  await firestore.collection("felhasznalok").doc("diak-uid").set({
    nev: "Diák Dóra", email: "diak@iskola.hu", szerep: "nincs"
  });
});

// ══════════════════════════════════════════
// VISSZAJELZÉS JÓVÁHAGYÁSA (visszajelzesJovahagyas)
// A skála betöltése, a jegy ellenőrzése és a tárolás bekötését ellenőrzi
// végponttól végpontig.
// ══════════════════════════════════════════

const kodja = async (fn) => {
  try { await fn(); } catch (e) { return e.details?.kod ?? `?${e.message}`; }
  return null;
};

async function beadasFelvetel({ rubrika, statusz = "javitva", ai } = {}) {
  await firestore.collection("feladatok").doc("f1").set({ tanar_id: "tanar-uid", rubrika: rubrika || {} });
  const ref = firestore.collection("beadasok").doc("b1");
  await ref.set({ tanar_id: "tanar-uid", feladat_id: "f1", statusz });
  await ref.collection("ertekeles").doc("ai").set(ai || {
    szempontok: [
      { kulcs: "tartalom", pont: 8, max: 10, megjegyzes: "jó" },
      { kulcs: "nyelvtan", pont: 6, max: 10, megjegyzes: "közepes" }
    ]
  });
  await ref.collection("ertekeles").doc("tanari").delete();
  return ref;
}

const tanariErtekeles = async (ref) => (await ref.collection("ertekeles").doc("tanari").get()).data();

test("jóváhagyás: a tanári értékelés tárolódik és a státusz 'elkuldve' lesz", async () => {
  const ref = await beadasFelvetel({ rubrika: { szempontok: [
    { kulcs: "tartalom", cim: "Tartalom", suly: 10 }, { kulcs: "nyelvtan", cim: "Nyelvtan", suly: 10 }
  ] } });
  const v = await logika.jovahagyasLogika("tanar-uid", { beadasId: "b1", jegy: 4, szoveg: "  Szép munka  " });
  assert.deepEqual(v, { siker: true });

  assert.equal((await ref.get()).data().statusz, "elkuldve");
  const t = await tanariErtekeles(ref);
  assert.equal(t.jegy, 4);
  assert.equal(t.szoveg, "Szép munka");
  assert.equal(t.tanar_id, "tanar-uid");
  assert.equal(t.osszpontszam, 14);
  assert.equal(t.max_pontszam, 20);
  assert.equal(t.szazalek, 70);
  assert.equal(t.szempontok[0].cim, "Tartalom");
  assert.ok(t.jovahagyva_at);
});

test("jóváhagyás: a jegy a feladat skáláján értelmeződik és kanonikus alakban tárolódik", async () => {
  // A–F skála: a "b" nem szerepel (kisbetű), az "B" igen
  const ref = await beadasFelvetel({ rubrika: { skala: { tipus: "fokozat", sablon: "af", fokozatok: [
    { cimke: "F", min: 0 }, { cimke: "C", min: 50 }, { cimke: "B", min: 70 }, { cimke: "A", min: 90 }
  ] } } });
  assert.equal(await kodja(() => logika.jovahagyasLogika("tanar-uid", { beadasId: "b1", jegy: 4, szoveg: "x" })), "jegy_ertek");
  assert.equal((await ref.get()).data().statusz, "javitva", "hibás jegynél nem változhat a státusz");
  assert.equal((await tanariErtekeles(ref)), undefined, "hibás jegynél nem íródhat értékelés");

  await logika.jovahagyasLogika("tanar-uid", { beadasId: "b1", jegy: " B ", szoveg: "x" });
  const t = await tanariErtekeles(ref);
  assert.equal(t.jegy, "B");
  assert.equal(t.jegy_tipus, "fokozat");
});

test("jóváhagyás: százalékos skálán 0–100 egész a jegy", async () => {
  const ref = await beadasFelvetel({ rubrika: { skala: { tipus: "szazalek" } } });
  assert.equal(await kodja(() => logika.jovahagyasLogika("tanar-uid", { beadasId: "b1", jegy: 101, szoveg: "x" })), "jegy_ertek");
  assert.equal(await kodja(() => logika.jovahagyasLogika("tanar-uid", { beadasId: "b1", jegy: 7.5, szoveg: "x" })), "jegy_ertek");
  await logika.jovahagyasLogika("tanar-uid", { beadasId: "b1", jegy: "85", szoveg: "x" });
  const t = await tanariErtekeles(ref);
  assert.equal(t.jegy, 85);
  assert.equal(t.jegy_tipus, "szazalek");
});

test("jóváhagyás: jegy nélkül (null) is elküldhető", async () => {
  const ref = await beadasFelvetel();
  await logika.jovahagyasLogika("tanar-uid", { beadasId: "b1", jegy: null, szoveg: "Csak szöveg" });
  assert.equal((await tanariErtekeles(ref)).jegy, null);
});

test("jóváhagyás: a régi (skála nélküli) feladat magyar 1–5 skálát kap", async () => {
  const ref = await beadasFelvetel({ rubrika: {} });
  assert.equal(await kodja(() => logika.jovahagyasLogika("tanar-uid", { beadasId: "b1", jegy: 6, szoveg: "x" })), "jegy_ertek");
  await logika.jovahagyasLogika("tanar-uid", { beadasId: "b1", jegy: "5", szoveg: "x" });
  assert.equal((await tanariErtekeles(ref)).jegy, 5);
});

test("jóváhagyás: a tanár módosíthatja a szempontpontot, de a határt nem léphetheti át", async () => {
  const ref = await beadasFelvetel();
  assert.equal(await kodja(() => logika.jovahagyasLogika("tanar-uid", {
    beadasId: "b1", szoveg: "x", szempontok: [{ kulcs: "tartalom", pont: 11 }]
  })), "pont_hatar");
  assert.equal((await ref.get()).data().statusz, "javitva");

  await logika.jovahagyasLogika("tanar-uid", {
    beadasId: "b1", szoveg: "x", szempontok: [{ kulcs: "tartalom", pont: 10, megjegyzes: "kiváló" }]
  });
  const t = await tanariErtekeles(ref);
  assert.equal(t.osszpontszam, 16);
  assert.equal(t.szempontok[0].megjegyzes, "kiváló");
});

test("jóváhagyás: üres szöveg, hiányzó azonosító, idegen és rossz státuszú beadás elutasítva", async () => {
  const ref = await beadasFelvetel();
  const h = (adat, uid = "tanar-uid") => kodja(() => logika.jovahagyasLogika(uid, adat));
  assert.equal(await h({ jegy: 4, szoveg: "x" }), "beadas_id_kell");
  assert.equal(await h({ beadasId: "b1", jegy: 4, szoveg: "   " }), "visszajelzes_ures");
  assert.equal(await h({ beadasId: "nincs", jegy: 4, szoveg: "x" }), "beadas_nincs");
  assert.equal(await h({ beadasId: "b1", jegy: 4, szoveg: "x" }, "masik-tanar"), "nem_a_te_beadasod");

  await ref.update({ statusz: "feldolgozas" });
  assert.equal(await h({ beadasId: "b1", jegy: 4, szoveg: "x" }), "statusz_nem_kuldheto");
  assert.equal((await tanariErtekeles(ref)), undefined);
});

test("jóváhagyás: már elküldött beadás újra jóváhagyható (javítás)", async () => {
  const ref = await beadasFelvetel({ statusz: "elkuldve" });
  await logika.jovahagyasLogika("tanar-uid", { beadasId: "b1", jegy: 3, szoveg: "Javítva" });
  assert.equal((await tanariErtekeles(ref)).szoveg, "Javítva");
});

// ══════════════════════════════════════════
// ÖNKISZOLGÁLÓ TANÁRI REGISZTRÁCIÓ
//
// Az Auth-ot egy kis hamis kliens helyettesíti (az emulátor csak a
// Firestore-t indítja); a tesztelt rész a döntési logika: ki kaphat
// tanári szerepet, és mi marad érintetlen.
// ══════════════════════════════════════════

const PROD = { tanariOnregisztracio: true };
const PILOT = { tanariOnregisztracio: false };

function hamisAuth(user) {
  const hivasok = [];
  return {
    hivasok,
    async getUser(uid) {
      if (!user) { const e = new Error("nincs"); e.code = "auth/user-not-found"; throw e; }
      return { uid, ...user };
    },
    async setCustomUserClaims(uid, claimek) { hivasok.push({ uid, claimek }); }
  };
}

async function tanariKerelmesProfil(extra = {}) {
  await firestore.collection("felhasznalok").doc("uj-uid").set({
    nev: "Új Tanár", email: "uj@iskola.hu", szerep: "nincs", tanari_kerelem: true, ...extra
  });
}

const tanariReg = (auth, beall = PROD, uid = "uj-uid") =>
  logika.tanariRegisztracioLogika(firestore, auth, uid, beall);

test("tanári regisztráció: megerősített e-mail + tanári kérelem → claim és tükör tanár", async () => {
  await tanariKerelmesProfil();
  const auth = hamisAuth({ email: "uj@iskola.hu", emailVerified: true, customClaims: {} });

  const r = await tanariReg(auth);
  assert.deepEqual(r, { szerep: "tanar", mar_tanar: false });
  assert.deepEqual(auth.hivasok, [{ uid: "uj-uid", claimek: { szerep: "tanar" } }]);

  const profil = (await firestore.collection("felhasznalok").doc("uj-uid").get()).data();
  assert.equal(profil.szerep, "tanar");
  assert.ok(profil.tanar_regisztralt, "a regisztráció időpontja rögzítve");
  assert.equal(profil.nev, "Új Tanár", "a profil többi mezője érintetlen");
});

test("tanári regisztráció (kredites prod): a hub ajándékkreditje a megerősített fióknak egyszer jár (2026-11-20)", async () => {
  await tanariKerelmesProfil();
  await firestore.doc("settings/credits").set({ signupBonus: 20, signupBonusDays: 30 });
  try {
    const auth = hamisAuth({ email: "uj@iskola.hu", emailVerified: true, customClaims: {} });
    await tanariReg(auth, { ...PROD, kredit: true });
    const u = (await firestore.collection("users").doc("uj-uid").get()).data();
    assert.equal(u.credits.included, 20);
    assert.ok(u.credits.signupBonusAt, "az ajándék időpontja rögzítve");
    const sor = (await firestore.collection("creditLedger").doc("signup-uj-uid").get()).data();
    assert.equal(sor.reason, "signup");
    assert.equal(sor.app, null, "mint a hub ajándéksora: app nélkül");
    // ismételt hívás (pl. újra belép, és még nem tanár a tokenje): nem ad újra
    await firestore.collection("felhasznalok").doc("uj-uid").set({ szerep: "nincs" }, { merge: true });
    await tanariReg(hamisAuth({ email: "uj@iskola.hu", emailVerified: true, customClaims: {} }), { ...PROD, kredit: true });
    assert.equal((await firestore.collection("users").doc("uj-uid").get()).data().credits.included, 20);
  } finally {
    await firestore.collection("users").doc("uj-uid").delete();
    await firestore.collection("creditLedger").doc("signup-uj-uid").delete();
    await firestore.doc("settings/credits").delete();
  }
});

test("tanári regisztráció: a pilotban (kikapcsolva) elutasítva, semmi nem változik", async () => {
  await tanariKerelmesProfil();
  const auth = hamisAuth({ email: "uj@iskola.hu", emailVerified: true });
  assert.equal(await kodja(() => tanariReg(auth, PILOT)), "onregisztracio_ki");
  assert.deepEqual(auth.hivasok, []);
  assert.equal((await firestore.collection("felhasznalok").doc("uj-uid").get()).data().szerep, "nincs");
});

test("tanári regisztráció: megerősítetlen e-mail → nincs tanári jog", async () => {
  await tanariKerelmesProfil();
  const auth = hamisAuth({ email: "uj@iskola.hu", emailVerified: false });
  assert.equal(await kodja(() => tanariReg(auth)), "email_nincs_megerositve");
  assert.deepEqual(auth.hivasok, []);
  assert.equal((await firestore.collection("felhasznalok").doc("uj-uid").get()).data().szerep, "nincs");
});

test("tanári regisztráció: e-mail-cím nélküli fiók nem lehet tanár", async () => {
  await tanariKerelmesProfil();
  const auth = hamisAuth({ emailVerified: true });
  assert.equal(await kodja(() => tanariReg(auth)), "email_nincs_megerositve");
});

test("tanári regisztráció: tanári kérelem nélküli fiók nem léptethető elő", async () => {
  // a beforeEach-ben létrehozott diak-uid: kérelem nélküli profil
  const auth = hamisAuth({ email: "diak@iskola.hu", emailVerified: true });
  assert.equal(await kodja(() => tanariReg(auth, PROD, "diak-uid")), "tanari_kerelem_hianyzik");
  assert.deepEqual(auth.hivasok, []);
  assert.equal((await firestore.collection("felhasznalok").doc("diak-uid").get()).data().szerep, "nincs");
});

test("tanári regisztráció: profil nélküli fiók elutasítva", async () => {
  const auth = hamisAuth({ email: "x@iskola.hu", emailVerified: true });
  assert.equal(await kodja(() => tanariReg(auth, PROD, "nincs-profil")), "tanari_kerelem_hianyzik");
});

test("tanári regisztráció: az admin jelző és az idegen claim megmarad", async () => {
  await tanariKerelmesProfil();
  const auth = hamisAuth({ email: "uj@iskola.hu", emailVerified: true, customClaims: { admin: true, x: 1 } });
  await tanariReg(auth);
  assert.deepEqual(auth.hivasok[0].claimek, { admin: true, x: 1, szerep: "tanar" });
});

test("tanári regisztráció: ismételt hívás ártalmatlan, és a lemaradt tükröt javítja", async () => {
  await tanariKerelmesProfil(); // a tükör még 'nincs', a claim már 'tanar'
  const auth = hamisAuth({ email: "uj@iskola.hu", emailVerified: true, customClaims: { szerep: "tanar" } });
  const r = await tanariReg(auth);
  assert.deepEqual(r, { szerep: "tanar", mar_tanar: true });
  assert.deepEqual(auth.hivasok, [], "a claimet nem írja újra");
  assert.equal((await firestore.collection("felhasznalok").doc("uj-uid").get()).data().szerep, "tanar");
});

test("tanári regisztráció: nem létező Auth-felhasználó → nincs_felhasznalo", async () => {
  assert.equal(await kodja(() => tanariReg(hamisAuth(null))), "nincs_felhasznalo");
});

// ══════════════════════════════════════════
// AI-HASZNÁLAT MÉRÉSE: rögzítés és jelentés
// ══════════════════════════════════════════

const ADAT = (prompt, kimenet, gondolkodas = 0) => ({
  modell: "gemini-3.8-flash", fo_modell: "gemini-3.8-flash", probalkozas: 1,
  hasznalat: { prompt, kimenet, gondolkodas, ossz: prompt + kimenet + gondolkodas },
  parts: [{ text: "x" }, { inline_data: { mime_type: "image/jpeg", data: "AAAA" } }]
});

test("mérés: a hívás rekordot hagy az ai_hasznalat gyűjteményben (tartalom nélkül)", async () => {
  await logika.aiHasznalatNaplo(
    { tanar_id: "tanar-uid", muvelet: "beadas_atiras", mod: "leveles", feladat_id: "f1", beadas_id: "b1" },
    ADAT(1000, 200, 300)
  );
  const snap = await firestore.collection("ai_hasznalat").get();
  assert.equal(snap.size, 1);
  const r = snap.docs[0].data();
  assert.equal(r.tanar_id, "tanar-uid");
  assert.equal(r.muvelet, "beadas_atiras");
  assert.equal(r.prompt, 1000);
  assert.equal(r.gondolkodas, 300);
  assert.equal(r.kep_db, 1);
  assert.ok(r.ido, "szerver-időbélyeg");
  assert.equal(r.kornyezet, "pilot", "a tesztkörnyezetben pilot a KORNYEZET alapértéke");
});

test("mérés: a jelentés a hónap rekordjaiból összesít, a más hónapét kihagyja, a neveket feloldja", async () => {
  await firestore.collection("felhasznalok").doc("tanar-uid").set({ nev: "Tanár Tamás", email: "t@x.hu", szerep: "tanar" });
  await firestore.collection("feladatok").doc("f1").set({ cim: "Levél a barátnak", tanar_id: "tanar-uid" });

  const rogzit = (muvelet, adat, ido, extra = {}) => firestore.collection("ai_hasznalat").add({
    tanar_id: "tanar-uid", muvelet, mod: "leveles", feladat_id: "f1", beadas_id: "b1",
    modell: "gemini-3.8-flash", prompt: adat.prompt, kimenet: adat.kimenet, gondolkodas: adat.gondolkodas || 0,
    ido, ...extra
  });
  await rogzit("beadas_atiras", { prompt: 10000, kimenet: 500 }, new Date("2026-10-03T10:00:00Z"));
  await rogzit("beadas_ertekeles", { prompt: 2000, kimenet: 900, gondolkodas: 2000 }, new Date("2026-10-03T10:00:30Z"));
  await rogzit("beadas_atiras", { prompt: 99999, kimenet: 9999 }, new Date("2026-09-30T23:59:59Z"));   // szeptember
  await rogzit("beadas_atiras", { prompt: 99999, kimenet: 9999 }, new Date("2026-11-01T00:00:00Z"));   // november

  const j = await logika.aiHasznalatJelentesLogika(firestore, "2026-10");
  assert.equal(j.honap, "2026-10");
  assert.equal(j.rekord_db, 2, "csak az októberi rekordok");
  assert.equal(j.csonkolt, false);
  assert.equal(j.beadas.mind.futas_db, 1);
  assert.equal(j.tanar[0].nev, "Tanár Tamás");
  assert.equal(j.feladat[0].cim, "Levél a barátnak");
  const ar = { be: 0.75, ki: 3.75 };
  const vart = (10000 * ar.be + 500 * ar.ki + 2000 * ar.be + (900 + 2000) * ar.ki) / 1e6;
  assert.ok(Math.abs(j.osszes.koltseg_usd - vart) < 1e-9, `${j.osszes.koltseg_usd} != ${vart}`);

  const szept = await logika.aiHasznalatJelentesLogika(firestore, "2026-09");
  assert.equal(szept.rekord_db, 1);
  const ures = await logika.aiHasznalatJelentesLogika(firestore, "2025-01");
  assert.equal(ures.rekord_db, 0);
  assert.equal(ures.osszes.hivas, 0);
});


// ── A beadás hivatkozásainak ellenőrzése (audit 1. kör, 2026-10-06) ──
// A beadást a kliens írja, ezért a szerver nem bízik a tanar_id-ban és a feladat osztályában.
// 2026-11-12 óta a beadás mindig beírt szöveg (képút nincs).

const rendes = () => ({
  beadas: {
    tanar_id: "tanar-uid", feladat_id: "f1",
    forras: "szoveg", szoveg: "Dear Ben, thank you for your letter."
  },
  feladat: { tanar_id: "tanar-uid" }
});

test("beadás-összerendelés: a szabályos beadás átmegy", () => {
  const { beadas, feladat } = rendes();
  assert.equal(logika.beadasOsszerendeles("b1", beadas, feladat), null);
});

test("beadás-összerendelés: a fotós (képutas) beadás elutasítva", () => {
  const { beadas, feladat } = rendes();
  delete beadas.forras; delete beadas.szoveg;
  beadas.kep_paths = ["beadasok/diak-uid/b1/1.jpg"];
  assert.equal(logika.beadasOsszerendeles("b1", beadas, feladat), "mod_nem_egyezik");
});

test("beadás-összerendelés: hamis tanár és hiányzó feladat elutasítva", () => {
  let { beadas, feladat } = rendes();
  beadas.tanar_id = "masik-tanar";
  assert.equal(logika.beadasOsszerendeles("b1", beadas, feladat), "tanar_nem_egyezik");
  ({ beadas } = rendes());
  assert.equal(logika.beadasOsszerendeles("b1", beadas, undefined), "feladat_nincs");
  // mindkét oldalon hiányzó tanár nem számít egyezésnek
  ({ beadas, feladat } = rendes());
  delete beadas.tanar_id; delete feladat.tanar_id;
  assert.equal(logika.beadasOsszerendeles("b1", beadas, feladat), "tanar_nem_egyezik");
});

test("jóváhagyás: hamis tanar_id-jú beadást az idegen tanár nem hagyhat jóvá", async () => {
  const ref = await beadasFelvetel();
  // a beadást a kliens hamisította: a feladat másik tanáré
  await firestore.collection("feladatok").doc("f1").update({ tanar_id: "valodi-tanar" });
  assert.equal(await kodja(() => logika.jovahagyasLogika("tanar-uid", { beadasId: "b1", jegy: 4, szoveg: "x" })), "nem_a_te_beadasod");
  assert.equal((await ref.get()).data().statusz, "javitva");
  assert.equal(await tanariErtekeles(ref), undefined);
});


// ── Külső audit 2. kör, A csomag (2026-10-07) ──

const eltelt = (perc) => new Date(Date.now() - perc * 60 * 1000);

async function foglalasHoz(statusz, { perc = 0, futas_id } = {}) {
  const ref = firestore.collection("beadasok").doc("bf1");
  await ref.set({ statusz, frissitve: eltelt(perc), ...(futas_id ? { futas_id } : {}) });
  return ref;
}

test("foglalás: az induló állapotból sikerül, a másodikra már nem (duplikált esemény)", async () => {
  const ref = await foglalasHoz("feltoltve");
  const id = await logika.beadasFoglalas(firestore, ref, { csakFeltoltve: true });
  assert.equal(typeof id, "string");
  const d = (await ref.get()).data();
  assert.equal(d.statusz, "folyamatban");
  assert.equal(d.futas_id, id);
  assert.equal(await logika.beadasFoglalas(firestore, ref, { csakFeltoltve: true }), null);
});

test("foglalás: párhuzamos kísérletből pontosan egy nyer", async () => {
  const ref = await foglalasHoz("feltoltve");
  const eredmenyek = await Promise.all([1, 2, 3, 4].map(() => logika.beadasFoglalas(firestore, ref, {})));
  assert.equal(eredmenyek.filter(Boolean).length, 1);
});

test("foglalás: a trigger csak 'feltoltve'-ből indul; az újrafuttatás hibából és javítottból is", async () => {
  const ref = await foglalasHoz("javitva");
  assert.equal(await logika.beadasFoglalas(firestore, ref, { csakFeltoltve: true }), null);
  assert.ok(await logika.beadasFoglalas(firestore, ref, {}));
  await foglalasHoz("hiba");
  assert.ok(await logika.beadasFoglalas(firestore, ref, {}));
});

test("foglalás: a friss 'folyamatban' védett, a lejárt foglalás újrafoglalható (megszakadt futás)", async () => {
  const ref = await foglalasHoz("folyamatban", { perc: 1, futas_id: "regi" });
  assert.equal(await logika.beadasFoglalas(firestore, ref, {}), null);
  await foglalasHoz("folyamatban", { perc: logika.FOGLALAS_LEJARAT_MS / 60000 + 1, futas_id: "regi" });
  const id = await logika.beadasFoglalas(firestore, ref, {});
  assert.ok(id);
  assert.equal((await ref.get()).data().futas_id, id);
});

test("hibaállapot: az elavult futás hibája nem írja felül az újabbat; a gazdáé igen", async () => {
  const ref = await foglalasHoz("folyamatban", { futas_id: "uj" });
  await logika.hibaraAllit("bf1", new Error("régi futás hibája"), "regi");
  assert.equal((await ref.get()).data().statusz, "folyamatban");
  await logika.hibaraAllit("bf1", new Error("a gazda hibája"), "uj");
  const d = (await ref.get()).data();
  assert.equal(d.statusz, "hiba");
  assert.equal(d.hiba, "a gazda hibája");
});

test("hibaállapot: futásazonosító nélküli (korai) hiba nem írja felül a másik élő futást", async () => {
  const ref = await foglalasHoz("folyamatban", { futas_id: "x" });
  await logika.hibaraAllit("bf1", new Error("korai hiba"));
  assert.equal((await ref.get()).data().statusz, "folyamatban");
  await foglalasHoz("feltoltve");
  await logika.hibaraAllit("bf1", new Error("korai hiba"));
  assert.equal((await ref.get()).data().statusz, "hiba");
});

const RUBRIKA = { szempontok: [
  { kulcs: "tartalom", cim: "Tartalom", suly: 10 },
  { kulcs: "nyelvtan", cim: "Nyelvtan", suly: 5 }
] };

test("szempont-tisztítás: a maximum a rubrikából jön, a pont 0..max közé szorul", () => {
  const r = logika.szempontokTisztitas([
    { kulcs: "tartalom", pont: 999, max: 1, megjegyzes: "x" },
    { kulcs: "nyelvtan", pont: -3, max: 100, megjegyzes: "y" }
  ], RUBRIKA, { hianyHiba: true });
  assert.deepEqual(r.map((x) => [x.kulcs, x.pont, x.max]), [["tartalom", 10, 10], ["nyelvtan", 0, 5]]);
});

test("szempont-tisztítás: nem szám pont/max, ismeretlen és dupla kulcs kezelve", () => {
  const r = logika.szempontokTisztitas([
    { kulcs: "tartalom", pont: "NaN", max: null },
    { kulcs: "tartalom", pont: 10, max: 10 },
    { kulcs: "nyelvtan", pont: Infinity, max: 5 },
    { kulcs: "kitalalt", pont: 50, max: 50 }
  ], RUBRIKA, { hianyHiba: true });
  assert.equal(r.length, 2, "ismeretlen kulcs eldobva, kulcsonként egy tétel");
  assert.deepEqual(r.map((x) => x.pont), [0, 0], "az első tétel számít, a nem véges pont 0");
});

test("szempont-tisztítás: hiányzó szempont – új feldolgozásnál hiba, jóváhagyásnál 0 pont", () => {
  const ai = [{ kulcs: "tartalom", pont: 7, max: 10 }];
  assert.throws(() => logika.szempontokTisztitas(ai, RUBRIKA, { hianyHiba: true }), /nyelvtan/);
  const r = logika.szempontokTisztitas(ai, RUBRIKA);
  assert.deepEqual(r.map((x) => [x.kulcs, x.pont, x.max]), [["tartalom", 7, 10], ["nyelvtan", 0, 5]]);
});

test("szempont-tisztítás: rubrika-szempontok nélkül csak a számokat szorítja", () => {
  const r = logika.szempontokTisztitas([{ kulcs: "a", pont: 99, max: 4 }, { kulcs: "b", pont: "x", max: -2 }], {});
  assert.deepEqual(r.map((x) => [x.pont, x.max]), [[4, 4], [0, 0]]);
  assert.deepEqual(logika.szempontokTisztitas(undefined, {}), []);
});

test("jóváhagyás: az AI túlzó pontjai a mentett adatból sem jutnak át a diáknak", async () => {
  const ref = await beadasFelvetel({ rubrika: RUBRIKA, ai: { szempontok: [
    { kulcs: "tartalom", pont: 999, max: 1, megjegyzes: "" },
    { kulcs: "nyelvtan", pont: 5, max: 5, megjegyzes: "" }
  ] } });
  await logika.jovahagyasLogika("tanar-uid", { beadasId: "b1", jegy: 5, szoveg: "x" });
  const t = await tanariErtekeles(ref);
  assert.equal(t.osszpontszam, 15);
  assert.equal(t.max_pontszam, 15);
  assert.equal(t.szazalek, 100);
});

test("AI-használat: hibás JSON válasznál is rögzül a tokenadat (egyszer)", async () => {
  const eredeti = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true, status: 200,
    json: async () => ({
      candidates: [{ content: { parts: [{ text: "ez nem json" }] } }],
      usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 20, totalTokenCount: 120 }
    })
  });
  try {
    await assert.rejects(
      () => logika.aiHivas("ertekeles", [], {}, { tanar_id: "t1", muvelet: "beadas_ertekeles", mod: "leveles" }),
      /nem érvényes JSON/
    );
  } finally {
    globalThis.fetch = eredeti;
  }
  const snap = await firestore.collection("ai_hasznalat").get();
  assert.equal(snap.size, 1);
  assert.equal(snap.docs[0].data().ossz, 120);
});

// ══════════════════════════════════════════
// FELADATLINK (linkInditas / linkLezaras)
// ══════════════════════════════════════════

const linkFeladat = (felul = {}) =>
  firestore.collection("feladatok").doc("lf1").set({ tanar_id: "tanar-uid", cim: "Levél", aktiv: true, rubrika: {}, ...felul });

test("link indítása: a token lenyomata a dokumentum azonosítója, 24 óra, 60-as plafon, nyitva", async () => {
  await linkFeladat();
  const most = Date.UTC(2026, 10, 12, 9, 0, 0);
  const r = await logika.linkInditasLogika(firestore, "tanar-uid", { feladatId: "lf1" }, { most });
  const { createHash } = await import("node:crypto");
  assert.match(r.token, /^[A-Za-z0-9_-]{32}$/);
  assert.equal(r.linkId, createHash("sha256").update(r.token).digest("hex"));
  const d = (await firestore.collection("linkek").doc(r.linkId).get()).data();
  assert.equal(d.feladat_id, "lf1");
  assert.equal(d.tanar_id, "tanar-uid");
  assert.equal(d.token, r.token);
  assert.equal(d.lezarva, false);
  assert.equal(d.beadas_db, 0);
  assert.equal(d.beadas_max, 60);
  assert.equal(d.lejar.toMillis() - most, 24 * 3600 * 1000);
  assert.ok(d.letrehozva, "szerver-időbélyeg");
});

test("link indítása: idegen, nem létező és lezárt feladatra elutasítva, semmi nem jön létre", async () => {
  await linkFeladat();
  assert.equal(await kodja(() => logika.linkInditasLogika(firestore, "masik-tanar", { feladatId: "lf1" })), "nem_a_te_feladatod");
  assert.equal(await kodja(() => logika.linkInditasLogika(firestore, "tanar-uid", { feladatId: "nincs" })), "feladat_nincs");
  assert.equal(await kodja(() => logika.linkInditasLogika(firestore, "tanar-uid", {})), "feladat_id_kell");
  assert.equal(await kodja(() => logika.linkInditasLogika(firestore, "tanar-uid", { feladatId: 42 })), "feladat_id_kell");
  await linkFeladat({ aktiv: false });
  assert.equal(await kodja(() => logika.linkInditasLogika(firestore, "tanar-uid", { feladatId: "lf1" })), "feladat_zart");
  assert.equal((await firestore.collection("linkek").get()).size, 0);
});

test("link indítása: egy feladathoz több link is indítható (pl. két csoport)", async () => {
  await linkFeladat();
  const a = await logika.linkInditasLogika(firestore, "tanar-uid", { feladatId: "lf1" });
  const b = await logika.linkInditasLogika(firestore, "tanar-uid", { feladatId: "lf1" });
  assert.notEqual(a.linkId, b.linkId);
  assert.equal((await firestore.collection("linkek").where("feladat_id", "==", "lf1").get()).size, 2);
});

test("link indítása: tokenütközésnél nem ír felül meglévő linket", async () => {
  await linkFeladat();
  const fix = () => "a".repeat(32);
  await logika.linkInditasLogika(firestore, "tanar-uid", { feladatId: "lf1" }, { tokenFn: fix });
  await assert.rejects(() => logika.linkInditasLogika(firestore, "tanar-uid", { feladatId: "lf1" }, { tokenFn: fix }));
  assert.equal((await firestore.collection("linkek").get()).size, 1);
});

test("link lezárása: a tulajdonos lezárhatja (ismételten is), idegen és rossz azonosító nem", async () => {
  await linkFeladat();
  const { linkId } = await logika.linkInditasLogika(firestore, "tanar-uid", { feladatId: "lf1" });
  assert.equal(await kodja(() => logika.linkLezarasLogika(firestore, "masik-tanar", { linkId })), "nem_a_te_linked");
  assert.equal((await firestore.collection("linkek").doc(linkId).get()).data().lezarva, false);
  assert.deepEqual(await logika.linkLezarasLogika(firestore, "tanar-uid", { linkId }), { lezarva: true });
  const d = (await firestore.collection("linkek").doc(linkId).get()).data();
  assert.equal(d.lezarva, true);
  assert.ok(d.lezarva_at);
  assert.deepEqual(await logika.linkLezarasLogika(firestore, "tanar-uid", { linkId }), { lezarva: true });
  assert.equal(await kodja(() => logika.linkLezarasLogika(firestore, "tanar-uid", { linkId: "f".repeat(64) })), "link_nincs");
  for (const rossz of [undefined, "", "x", "../" + "a".repeat(61), 42]) {
    assert.equal(await kodja(() => logika.linkLezarasLogika(firestore, "tanar-uid", { linkId: rossz })), "link_id_kell", String(rossz));
  }
});

// ══════════════════════════════════════════
// A DIÁK A FELADATLINKEN (linkAdatok / linkBeadas) – belépés nélkül
// ══════════════════════════════════════════

const JELZES_OK = { elhagyas_db: 1, elhagyas_mp: 5, beillesztes_db: 0, beillesztett_karakter: 0, beillesztett_tartomanyok: [],
  beillesztes_kiserlet_db: 1, nagy_betoldas_db: 0, irasi_mp: 120, osszes_mp: 300,
  esemenyek: [{ t: 5, tipus: "beillesztes_kiserlet", ertek: 0 }] };

async function diakLink(feladatFelul = {}, { most = Date.now() } = {}) {
  await firestore.collection("feladatok").doc("df1").set({
    tanar_id: "tanar-uid", cim: "Letter to Ben", aktiv: true,
    rubrika: { nyelv: "angol", feladat_leiras: "Write a letter.", min_szo: 120, max_szo: 180, egyeb_utasitas: "TITKOS",
      szempontok: [{ kulcs: "nyelvtan", cim: "Nyelvtan", suly: 10 }] },
    ...feladatFelul
  });
  return logika.linkInditasLogika(firestore, "tanar-uid", { feladatId: "df1" }, { most });
}
const beadas = (token, felul = {}) => logika.linkBeadasLogika(firestore, {
  token, becenev: "Kék Sárkány", szoveg: "Dear Ben,\r\nthank you for your letter.", jelzesek: JELZES_OK, ...felul
});

test("diák: a linkAdatok a feladat diáknak szóló részét adja, a tanár belső mezőit nem", async () => {
  const { token } = await diakLink();
  const r = await logika.linkAdatokLogika(firestore, { token });
  assert.equal(r.allapot, "aktiv");
  assert.equal(r.cim, "Letter to Ben");
  assert.equal(r.feladat.leiras, "Write a letter.");
  assert.equal(r.feladat.min_szo, 120);
  assert.deepEqual(r.feladat.szempontok, [{ cim: "Nyelvtan", suly: 10 }]);
  assert.ok(!JSON.stringify(r).includes("TITKOS"), "a tanár külön kérése az AI-nak nem megy ki");
  assert.ok(!JSON.stringify(r).includes("tanar-uid"), "a tanár azonosítója nem megy ki");
});

test("diák: lejárt, lezárt link és lezárt feladat – csak az állapot és a cím megy ki", async () => {
  const most = Date.now();
  const regi = await diakLink({}, { most: most - 25 * 3600 * 1000 });
  assert.deepEqual(await logika.linkAdatokLogika(firestore, { token: regi.token }), { allapot: "lejart", cim: "Letter to Ben" });
  const { token, linkId } = await diakLink();
  await logika.linkLezarasLogika(firestore, "tanar-uid", { linkId });
  assert.equal((await logika.linkAdatokLogika(firestore, { token })).allapot, "lezarva");
  const harmadik = await diakLink();
  await firestore.collection("feladatok").doc("df1").update({ aktiv: false });
  assert.equal((await logika.linkAdatokLogika(firestore, { token: harmadik.token })).allapot, "lezarva");
});

test("diák: ismeretlen token ugyanazt a hibát adja, mint a rossz alakú", async () => {
  assert.equal(await kodja(() => logika.linkAdatokLogika(firestore, { token: "a".repeat(32) })), "link_ervenytelen");
  assert.equal(await kodja(() => logika.linkAdatokLogika(firestore, { token: "rossz" })), "link_ervenytelen");
});

test("diák: a beadás létrejön (azonosító = a diák tokenjének lenyomata), nő a számláló, NEM indul AI", async () => {
  const { token, linkId } = await diakLink();
  const eredeti = globalThis.fetch;
  let aiHivas = 0;
  globalThis.fetch = async () => { aiHivas++; throw new Error("nem szabad AI-t hívni"); };
  try {
    const r = await beadas(token);
    const { createHash } = await import("node:crypto");
    assert.match(r.diakToken, /^[A-Za-z0-9_-]{32}$/);
    const id = createHash("sha256").update(r.diakToken).digest("hex");
    const b = (await firestore.collection("beadasok").doc(id).get()).data();
    assert.equal(b.feladat_id, "df1");
    assert.equal(b.tanar_id, "tanar-uid");
    assert.equal(b.link_id, linkId);
    assert.equal(b.becenev, "Kék Sárkány");
    assert.equal(b.szoveg, "Dear Ben,\nthank you for your letter.", "a sorvégek egységesítve");
    assert.equal(b.statusz, "feltoltve");
    assert.deepEqual(b.jelzesek, JELZES_OK);
    assert.ok(b.diaklink_lejar && b.letrehozva);
    assert.equal((await firestore.collection("linkek").doc(linkId).get()).data().beadas_db, 1);
    assert.equal(aiHivas, 0);
    assert.equal((await firestore.collection("ai_hasznalat").get()).size, 0);
  } finally {
    globalThis.fetch = eredeti;
  }
});

test("diák: a becenév linkenként egyedi (kis/nagybetű, ékezet, szóköz nem számít); másik linken szabad", async () => {
  const elso = await diakLink();
  await beadas(elso.token);
  for (const nev of ["kék sárkány", "KEK-SARKANY", " Kék  Sárkány "]) {
    assert.equal(await kodja(() => beadas(elso.token, { becenev: nev })), "becenev_foglalt", nev);
  }
  await beadas(elso.token, { becenev: "Kék Sárkány 2" });
  const masodik = await diakLink();
  await beadas(masodik.token);
  assert.equal((await firestore.collection("linkek").doc(elso.linkId).get()).data().beadas_db, 2);
});

test("diák: lejárt, lezárt, betelt link és lezárt feladat – nincs beadás, a számláló nem nő", async () => {
  const most = Date.now();
  const regi = await diakLink({}, { most: most - 25 * 3600 * 1000 });
  assert.equal(await kodja(() => beadas(regi.token)), "link_lejart");
  const lezart = await diakLink();
  await logika.linkLezarasLogika(firestore, "tanar-uid", { linkId: lezart.linkId });
  assert.equal(await kodja(() => beadas(lezart.token)), "link_lezarva");
  const tele = await diakLink();
  await firestore.collection("linkek").doc(tele.linkId).update({ beadas_db: 60 });
  assert.equal(await kodja(() => beadas(tele.token)), "link_betelt");
  const zartFeladat = await diakLink();
  await firestore.collection("feladatok").doc("df1").update({ aktiv: false });
  assert.equal(await kodja(() => beadas(zartFeladat.token)), "link_lezarva");
  assert.equal((await firestore.collection("beadasok").get()).size, 0);
});

test("diák: hibás bemenet adatbázis-írás előtt elutasítva", async () => {
  const { token } = await diakLink();
  assert.equal(await kodja(() => beadas("rossz")), "link_ervenytelen");
  assert.equal(await kodja(() => beadas(token, { becenev: "x" })), "becenev_ervenytelen");
  assert.equal(await kodja(() => beadas(token, { becenev: "a".repeat(31) })), "becenev_ervenytelen");
  assert.equal(await kodja(() => beadas(token, { szoveg: "   " })), "szoveg_ervenytelen");
  assert.equal(await kodja(() => beadas(token, { szoveg: "a".repeat(20001) })), "szoveg_ervenytelen");
  assert.equal(await kodja(() => beadas(token, { jelzesek: { ...JELZES_OK, extra: 1 } })), "jelzesek_ervenytelen");
  assert.equal(await kodja(() => beadas(token, { jelzesek: undefined })), "jelzesek_ervenytelen");
  assert.equal((await firestore.collection("beadasok").get()).size, 0);
});

test("diák: a beadás után a tanár „Értékelés indítása” gombja (beadasUjrafuttatas) feldolgozhatja – az összerendelés rendben", async () => {
  const { token } = await diakLink();
  const r = await beadas(token);
  const { createHash } = await import("node:crypto");
  const id = createHash("sha256").update(r.diakToken).digest("hex");
  const b = (await firestore.collection("beadasok").doc(id).get()).data();
  const f = (await firestore.collection("feladatok").doc("df1").get()).data();
  assert.equal(logika.beadasOsszerendeles(id, b, f), null);
});

// ══════════════════════════════════════════
// A DIÁK VISSZAJELZÉSE (diakVisszajelzes) – belépés nélkül, a saját diáklinkjén
// ══════════════════════════════════════════

const lenyomat = async (tok) => (await import("node:crypto")).createHash("sha256").update(tok).digest("hex");
const NAP = 24 * 60 * 60 * 1000;

test("diáklink: jóváhagyás előtt csak a várakozás látszik, utána csak a tanár jóváhagyott visszajelzése", async () => {
  const { token } = await diakLink();
  const { diakToken } = await beadas(token);
  const id = await lenyomat(diakToken);
  const elotte = await logika.diakVisszajelzesLogika(firestore, { token: diakToken });
  assert.equal(elotte.allapot, "varakozik");
  assert.equal(elotte.cim, "Letter to Ben");
  assert.equal(elotte.becenev, "Kék Sárkány");
  assert.equal(elotte.visszajelzes, undefined);
  // a saját beadott szövegét jóváhagyás előtt is látja (2026-11-23)
  assert.equal(elotte.szoveg, "Dear Ben,\nthank you for your letter.");

  // Az AI már értékelt (javitva), de a tanár még nem hagyta jóvá: a diák semmit nem lát belőle.
  const ref = firestore.collection("beadasok").doc(id);
  await ref.collection("ertekeles").doc("ai").set({
    szempontok: [{ kulcs: "nyelvtan", pont: 7, max: 10, megjegyzes: "AI-TITOK" }], diak_szoveg: "AI-TITOK"
  });
  await ref.update({ statusz: "javitva" });
  assert.equal((await logika.diakVisszajelzesLogika(firestore, { token: diakToken })).allapot, "varakozik");

  await logika.jovahagyasLogika("tanar-uid", {
    beadasId: id, jegy: 4, szoveg: "Szép munka!", szempontok: [{ kulcs: "nyelvtan", pont: 8, megjegyzes: "Jó" }]
  });
  const v = await logika.diakVisszajelzesLogika(firestore, { token: diakToken });
  assert.equal(v.allapot, "kesz");
  assert.equal(v.szoveg, "Dear Ben,\nthank you for your letter.");
  assert.equal(v.visszajelzes.jegy, 4);
  assert.equal(v.visszajelzes.szoveg, "Szép munka!");
  assert.deepEqual(v.visszajelzes.szempontok, [{ cim: "Nyelvtan", pont: 8, max: 10, megjegyzes: "Jó" }]);
  assert.equal(v.visszajelzes.osszpontszam, 8);
  assert.ok(v.visszajelzes.jovahagyva);
  const json = JSON.stringify(v);
  assert.ok(!json.includes("AI-TITOK"), "az AI nyers értékelése nem megy ki");
  assert.ok(!json.includes("tanar-uid"), "a tanár azonosítója nem megy ki");
  assert.ok(!json.includes("beillesztes") && !json.includes("elhagyas"), "az írás közbeni jelzések nem mennek ki");
  assert.ok(!json.includes(id), "a beadás azonosítója sem");
});

test("diáklink: lejárt link után csak az állapot; ismeretlen, rossz alakú és nem feladatlinkes token elutasítva", async () => {
  const { token } = await diakLink();
  const { diakToken } = await beadas(token);
  await firestore.collection("beadasok").doc(await lenyomat(diakToken)).update({ diaklink_lejar: new Date(Date.now() - 1000) });
  assert.deepEqual(await logika.diakVisszajelzesLogika(firestore, { token: diakToken }), { allapot: "lejart" });

  assert.equal(await kodja(() => logika.diakVisszajelzesLogika(firestore, { token: "a".repeat(32) })), "diaklink_ervenytelen");
  assert.equal(await kodja(() => logika.diakVisszajelzesLogika(firestore, { token: "rossz" })), "diaklink_ervenytelen");
  assert.equal(await kodja(() => logika.diakVisszajelzesLogika(firestore, {})), "diaklink_ervenytelen");
  // a lenyomat egyezik, de a beadás nem a feladatlinken született (nincs link_id): nincs diáklinkje
  const kezi = "b".repeat(32);
  await firestore.collection("beadasok").doc(await lenyomat(kezi)).set({ tanar_id: "tanar-uid", feladat_id: "df1", statusz: "elkuldve" });
  assert.equal(await kodja(() => logika.diakVisszajelzesLogika(firestore, { token: kezi })), "diaklink_ervenytelen");
});

test("diáklink: a jóváhagyás a lejárathoz közeli linket 7 nappal meghosszabbítja, a távolihoz nem nyúl", async () => {
  const { token } = await diakLink();
  const { diakToken } = await beadas(token);
  const id = await lenyomat(diakToken);
  const ref = firestore.collection("beadasok").doc(id);
  await ref.update({ statusz: "javitva", diaklink_lejar: new Date(Date.now() + NAP) });
  await logika.jovahagyasLogika("tanar-uid", { beadasId: id, jegy: 4, szoveg: "Szép munka!" });
  const uj = (await ref.get()).data().diaklink_lejar.toMillis();
  assert.ok(uj >= Date.now() + 7 * NAP - 60 * 1000, "legalább 7 nap a jóváhagyástól");

  const tavoli = new Date(Date.now() + 10 * NAP);
  await ref.update({ diaklink_lejar: tavoli });
  await logika.jovahagyasLogika("tanar-uid", { beadasId: id, jegy: 3, szoveg: "Javítva" });
  assert.equal((await ref.get()).data().diaklink_lejar.toMillis(), tavoli.getTime());
});

test("takarítás: a 12 hónapnál régebbi beadás (értékeléssel) és link törlődik, a lejárt link becenevei is; a friss marad", async () => {
  const most = Date.now();
  const friss = await diakLink();
  const { diakToken } = await beadas(friss.token);
  const lejart = await diakLink({}, { most: most - 3 * NAP }); // két napja lejárt
  await firestore.collection("linkek").doc(lejart.linkId).collection("becenevek").doc("kek-sarkany").set({ beadas_id: "x" });
  const regi = firestore.collection("beadasok").doc("regi-beadas");
  await regi.set({ tanar_id: "tanar-uid", feladat_id: "df1", statusz: "elkuldve", letrehozva: new Date(most - 400 * NAP) });
  await regi.collection("ertekeles").doc("tanari").set({ szoveg: "régi" });
  const regiLink = await diakLink({}, { most: most - 400 * NAP });

  const r = await logika.takaritasLogika(firestore, { most });
  assert.equal(r.beadasok, 1);
  assert.equal(r.linkek, 1);
  assert.equal((await regi.get()).exists, false);
  assert.equal((await regi.collection("ertekeles").doc("tanari").get()).exists, false, "az értékelés is törlődik");
  assert.equal((await firestore.collection("linkek").doc(regiLink.linkId).get()).exists, false);
  assert.equal((await firestore.collection("linkek").doc(lejart.linkId).get()).exists, true, "a lejárt link a tanárnál marad");
  assert.equal((await firestore.collection("linkek").doc(lejart.linkId).collection("becenevek").get()).size, 0);
  assert.equal((await firestore.collection("beadasok").doc(await lenyomat(diakToken)).get()).exists, true);
  assert.equal((await firestore.collection("linkek").doc(friss.linkId).collection("becenevek").get()).size, 1,
    "az élő link becenév-foglalása megmarad");
});

// ══════════════════════════════════════════
// CSOPORTOK (8b): a link és a beadás csoporthoz rendelése
// ══════════════════════════════════════════

test("csoport: a link a tanár saját, nyitott csoportjához rendelhető; a beadás és a diákoldal is tudja", async () => {
  await firestore.collection("csoportok").doc("cs1").set({ tanar_id: "tanar-uid", nev: "9.B angol", aktiv: true });
  await diakLink();
  const r = await logika.linkInditasLogika(firestore, "tanar-uid", { feladatId: "df1", csoportId: "cs1" });
  assert.equal((await firestore.collection("linkek").doc(r.linkId).get()).data().csoport_id, "cs1");
  assert.equal((await logika.linkAdatokLogika(firestore, { token: r.token })).csoportos, true);
  const { diakToken } = await beadas(r.token);
  const id = (await import("node:crypto")).createHash("sha256").update(diakToken).digest("hex");
  assert.equal((await firestore.collection("beadasok").doc(id).get()).data().csoport_id, "cs1");
  // csoport nélkül: null, és a diákoldal nem kér állandó becenevet
  const sima = await diakLink();
  assert.equal((await firestore.collection("linkek").doc(sima.linkId).get()).data().csoport_id, null);
  assert.equal((await logika.linkAdatokLogika(firestore, { token: sima.token })).csoportos, false);
  await firestore.collection("csoportok").doc("cs1").delete();
});

test("csoport: idegen, archivált, nem létező és rossz alakú csoporttal nincs link", async () => {
  await firestore.collection("csoportok").doc("idegen").set({ tanar_id: "masik-tanar", nev: "X", aktiv: true });
  await firestore.collection("csoportok").doc("archiv").set({ tanar_id: "tanar-uid", nev: "Régi", aktiv: false });
  await diakLink();
  const elotte = (await firestore.collection("linkek").get()).size;
  for (const csoportId of ["idegen", "archiv", "nincs-ilyen", "../x", 42, "a".repeat(129)]) {
    assert.equal(await kodja(() => logika.linkInditasLogika(firestore, "tanar-uid", { feladatId: "df1", csoportId })),
      "csoport_ervenytelen", String(csoportId).slice(0, 20));
  }
  assert.equal((await firestore.collection("linkek").get()).size, elotte, "nem jött létre link");
  await firestore.collection("csoportok").doc("idegen").delete();
  await firestore.collection("csoportok").doc("archiv").delete();
});

// ── 8b/2: párosítás becenév szerint ──

async function csoportosLink(csoportId = "csp") {
  await firestore.collection("csoportok").doc(csoportId).set({ tanar_id: "tanar-uid", nev: "9.B angol", aktiv: true });
  await diakLink();
  return logika.linkInditasLogika(firestore, "tanar-uid", { feladatId: "df1", csoportId });
}
const csDiakok = async (cs = "csp") => (await firestore.collection("csoportok").doc(cs).collection("diakok").get()).docs;
const beadasAdat = async (diakToken) => (await firestore.collection("beadasok").doc(await lenyomat(diakToken)).get()).data();
const csoportTorles = async (cs = "csp") => firestore.recursiveDelete(firestore.collection("csoportok").doc(cs));

test("párosítás: a csoportban az azonos becenév (kis/nagybetű, ékezet nélkül is) ugyanaz a diák, más becenév új diák", async () => {
  const a = await csoportosLink();
  const b = await csoportosLink();
  const elso = await beadas(a.token, { becenev: "Kék Sárkány" });
  const masodik = await beadas(b.token, { becenev: "kek sarkany" });
  const harmadik = await beadas(b.token, { becenev: "Zöld Béka" });
  const diakok = await csDiakok();
  assert.equal(diakok.length, 2);
  const d1 = (await beadasAdat(elso.diakToken)).csoport_diak_id;
  assert.ok(d1);
  assert.equal((await beadasAdat(masodik.diakToken)).csoport_diak_id, d1);
  assert.notEqual((await beadasAdat(harmadik.diakToken)).csoport_diak_id, d1);
  const kek = diakok.find((d) => d.id === d1).data();
  assert.equal(kek.nev, "Kék Sárkány", "az első beadás beceneve a név");
  assert.deepEqual(kek.becenevek, ["keksarkany"]);
  assert.ok(kek.utolso_beadas);
  // csoport nélküli link: nincs párosítás
  const sima = await diakLink();
  const s = await beadas(sima.token, { becenev: "Kék Sárkány" });
  assert.equal((await beadasAdat(s.diakToken)).csoport_diak_id, null);
  await csoportTorles();
});

test("összevonás: a forrás beadásai és becenevei a célhoz kerülnek, a következő beadás is oda; idegen nem vonhat össze", async () => {
  const l1 = await csoportosLink();
  const peti = await beadas(l1.token, { becenev: "Peti" });
  const peter = await beadas(l1.token, { becenev: "Peter" });
  const cel = (await beadasAdat(peti.diakToken)).csoport_diak_id;
  const forras = (await beadasAdat(peter.diakToken)).csoport_diak_id;

  assert.equal(await kodja(() => logika.csoportDiakOsszevonasLogika(firestore, "masik-tanar",
    { csoportId: "csp", celDiakId: cel, forrasDiakId: forras })), "csoport_nincs");
  assert.equal(await kodja(() => logika.csoportDiakOsszevonasLogika(firestore, "tanar-uid",
    { csoportId: "csp", celDiakId: cel, forrasDiakId: cel })), "osszevonas_onmagaval");
  assert.equal(await kodja(() => logika.csoportDiakOsszevonasLogika(firestore, "tanar-uid",
    { csoportId: "csp", celDiakId: cel, forrasDiakId: "nincs-ilyen" })), "csoport_diak_nincs");

  const r = await logika.csoportDiakOsszevonasLogika(firestore, "tanar-uid", { csoportId: "csp", celDiakId: cel, forrasDiakId: forras });
  assert.deepEqual(r, { diakId: cel, athelyezve: 1 });
  assert.equal((await beadasAdat(peter.diakToken)).csoport_diak_id, cel);
  const diakok = await csDiakok();
  assert.equal(diakok.length, 1, "a forrás megszűnt");
  assert.deepEqual(diakok[0].data().becenevek.sort(), ["peter", "peti"]);
  assert.equal(diakok[0].data().nev, "Peti");
  // a tanár megtanította: a következő „Peter” már a célhoz kerül
  const l2 = await csoportosLink();
  const ujra = await beadas(l2.token, { becenev: "Peter" });
  assert.equal((await beadasAdat(ujra.diakToken)).csoport_diak_id, cel);
  await csoportTorles();
});

test("leválasztás: a téves összevonás visszacsinálható; az egyetlen beadás nem választható le; idegen nem bonthat", async () => {
  const l1 = await csoportosLink();
  const peti = await beadas(l1.token, { becenev: "Peti" });
  const peter = await beadas(l1.token, { becenev: "Peter" });
  const cel = (await beadasAdat(peti.diakToken)).csoport_diak_id;
  const forras = (await beadasAdat(peter.diakToken)).csoport_diak_id;
  const peterId = await lenyomat(peter.diakToken);
  assert.equal(await kodja(() => logika.csoportBeadasLevalasztasLogika(firestore, "tanar-uid", { beadasId: peterId })),
    "levalasztas_egyetlen");
  await logika.csoportDiakOsszevonasLogika(firestore, "tanar-uid", { csoportId: "csp", celDiakId: cel, forrasDiakId: forras });

  assert.equal(await kodja(() => logika.csoportBeadasLevalasztasLogika(firestore, "masik-tanar", { beadasId: peterId })),
    "beadas_nincs");
  const r = await logika.csoportBeadasLevalasztasLogika(firestore, "tanar-uid", { beadasId: peterId });
  assert.notEqual(r.diakId, cel);
  assert.equal((await beadasAdat(peter.diakToken)).csoport_diak_id, r.diakId);
  const diakok = Object.fromEntries((await csDiakok()).map((d) => [d.id, d.data()]));
  assert.deepEqual(diakok[cel].becenevek, ["peti"]);
  assert.deepEqual(diakok[r.diakId].becenevek, ["peter"]);
  assert.equal(diakok[r.diakId].nev, "Peter");
  // a következő „Peter” az új (leválasztott) diákhoz kerül
  const l2 = await csoportosLink();
  const ujra = await beadas(l2.token, { becenev: "Peter" });
  assert.equal((await beadasAdat(ujra.diakToken)).csoport_diak_id, r.diakId);
  await csoportTorles();
});

test("takarítás: a 12 hónapja nem beadó csoport-diák és a becenevei törlődnek, az aktív marad", async () => {
  const most = Date.now();
  const cs = firestore.collection("csoportok").doc("cst");
  await cs.set({ tanar_id: "tanar-uid", nev: "Régi", aktiv: true });
  await cs.collection("diakok").doc("regi").set({ nev: "Régi", becenevek: ["regi"], utolso_beadas: new Date(most - 400 * NAP) });
  await cs.collection("becenevek").doc("regi").set({ diak_id: "regi" });
  await cs.collection("diakok").doc("friss").set({ nev: "Friss", becenevek: ["friss"], utolso_beadas: new Date(most - 10 * NAP) });
  await cs.collection("becenevek").doc("friss").set({ diak_id: "friss" });
  const r = await logika.takaritasLogika(firestore, { most });
  assert.equal(r.csoport_diakok, 1);
  assert.equal((await cs.collection("diakok").doc("regi").get()).exists, false);
  assert.equal((await cs.collection("becenevek").doc("regi").get()).exists, false);
  assert.equal((await cs.collection("diakok").doc("friss").get()).exists, true);
  assert.equal((await cs.collection("becenevek").doc("friss").get()).exists, true);
  assert.equal((await cs.get()).exists, true, "a csoport megmarad");
  await csoportTorles("cst");
});

// ══════════════════════════════════════════
// BEADÁS TÖRLÉSE (beadasTorles, 2026-11-24) – a tanár a javítási sorból véglegesen törli
// ══════════════════════════════════════════

test("törlés: a beadás az értékeléssel együtt törlődik, a becenév felszabadul, a számláló csökken", async () => {
  const { token, linkId } = await diakLink();
  const { diakToken } = await beadas(token);
  const masik = await beadas(token, { becenev: "Zöld Béka" });
  const id = await lenyomat(diakToken);
  const ref = firestore.collection("beadasok").doc(id);
  await ref.collection("ertekeles").doc("ai").set({ diak_szoveg: "AI" });
  await ref.update({ statusz: "javitva" });
  await logika.jovahagyasLogika("tanar-uid", { beadasId: id, jegy: 4, szoveg: "Szép munka!" });

  assert.deepEqual(await logika.beadasTorlesLogika(firestore, "tanar-uid", { beadasId: id }), { torolve: true, csoportDiakTorolve: false });
  assert.equal((await ref.get()).exists, false);
  assert.equal((await ref.collection("ertekeles").get()).size, 0, "az AI- és a tanári értékelés is törlődik");
  const link = firestore.collection("linkek").doc(linkId);
  assert.equal((await link.get()).data().beadas_db, 1);
  assert.equal((await link.collection("becenevek").doc("keksarkany").get()).exists, false, "a becenév újra szabad");
  assert.equal(await kodja(() => logika.diakVisszajelzesLogika(firestore, { token: diakToken })), "diaklink_ervenytelen");
  // a másik diák beadása érintetlen, és ugyanazzal a becenévvel újra be lehet adni
  assert.equal((await firestore.collection("beadasok").doc(await lenyomat(masik.diakToken)).get()).exists, true);
  await beadas(token);
  assert.equal((await link.get()).data().beadas_db, 2);
});

test("törlés: idegen tanár, ismeretlen és rossz azonosító elutasítva; feldolgozás alatt nem törölhető", async () => {
  const { token } = await diakLink();
  const { diakToken } = await beadas(token);
  const id = await lenyomat(diakToken);
  const ref = firestore.collection("beadasok").doc(id);
  assert.equal(await kodja(() => logika.beadasTorlesLogika(firestore, "masik-tanar", { beadasId: id })), "beadas_nincs");
  assert.equal(await kodja(() => logika.beadasTorlesLogika(firestore, "tanar-uid", { beadasId: "f".repeat(64) })), "beadas_nincs");
  for (const rossz of [undefined, "", "../x", 42]) {
    assert.equal(await kodja(() => logika.beadasTorlesLogika(firestore, "tanar-uid", { beadasId: rossz })), "beadas_id_kell", String(rossz));
  }
  for (const statusz of ["sorban", "folyamatban"]) {
    await ref.update({ statusz });
    assert.equal(await kodja(() => logika.beadasTorlesLogika(firestore, "tanar-uid", { beadasId: id })), "beadas_folyamatban", statusz);
  }
  assert.equal((await ref.get()).exists, true);
  await ref.update({ statusz: "hiba" });
  await logika.beadasTorlesLogika(firestore, "tanar-uid", { beadasId: id });
  assert.equal((await ref.get()).exists, false, "hibás állapotban törölhető");
});

test("törlés: a csoport diákja az utolsó beadásával megszűnik (a becenév-hozzárendeléssel), korábbi beadás mellett marad", async () => {
  const l1 = await csoportosLink();
  const l2 = await csoportosLink();
  const elso = await beadas(l1.token, { becenev: "Peti" });
  const masodik = await beadas(l2.token, { becenev: "Peti" });
  const diakId = (await beadasAdat(elso.diakToken)).csoport_diak_id;
  const cs = firestore.collection("csoportok").doc("csp");

  const r1 = await logika.beadasTorlesLogika(firestore, "tanar-uid", { beadasId: await lenyomat(masodik.diakToken) });
  assert.equal(r1.csoportDiakTorolve, false);
  assert.equal((await cs.collection("diakok").doc(diakId).get()).exists, true, "van még beadása");

  const r2 = await logika.beadasTorlesLogika(firestore, "tanar-uid", { beadasId: await lenyomat(elso.diakToken) });
  assert.equal(r2.csoportDiakTorolve, true);
  assert.equal((await cs.collection("diakok").doc(diakId).get()).exists, false);
  assert.equal((await cs.collection("becenevek").doc("peti").get()).exists, false);
  assert.equal((await cs.get()).exists, true, "a csoport megmarad");
  await csoportTorles();
});

test("diák törlése: minden beadása (értékeléssel), becenevei és foglalásai törlődnek; a többi diák és a csoport marad", async () => {
  const l1 = await csoportosLink();
  const l2 = await csoportosLink();
  const p1 = await beadas(l1.token, { becenev: "Peti" });
  const p2 = await beadas(l2.token, { becenev: "Peti" });
  const masik = await beadas(l1.token, { becenev: "Anna" });
  const diakId = (await beadasAdat(p1.diakToken)).csoport_diak_id;
  const p1Ref = firestore.collection("beadasok").doc(await lenyomat(p1.diakToken));
  await p1Ref.collection("ertekeles").doc("tanari").set({ szoveg: "x" });
  const cs = firestore.collection("csoportok").doc("csp");

  assert.equal(await kodja(() => logika.csoportDiakTorlesLogika(firestore, "masik-tanar", { csoportId: "csp", diakId })), "csoport_nincs");
  await p1Ref.update({ statusz: "folyamatban" });
  assert.equal(await kodja(() => logika.csoportDiakTorlesLogika(firestore, "tanar-uid", { csoportId: "csp", diakId })), "beadas_folyamatban");
  await p1Ref.update({ statusz: "elkuldve" });

  assert.deepEqual(await logika.csoportDiakTorlesLogika(firestore, "tanar-uid", { csoportId: "csp", diakId }), { torolve: true, beadasok: 2 });
  assert.equal((await p1Ref.get()).exists, false);
  assert.equal((await p1Ref.collection("ertekeles").get()).size, 0);
  assert.equal((await firestore.collection("beadasok").doc(await lenyomat(p2.diakToken)).get()).exists, false);
  assert.equal((await cs.collection("diakok").doc(diakId).get()).exists, false);
  assert.equal((await cs.collection("becenevek").doc("peti").get()).exists, false);
  for (const l of [l1, l2]) {
    assert.equal((await firestore.collection("linkek").doc(l.linkId).collection("becenevek").doc("peti").get()).exists, false);
  }
  assert.equal((await firestore.collection("linkek").doc(l1.linkId).get()).data().beadas_db, 1, "csak Peti beadása vonódik le");
  assert.equal((await firestore.collection("beadasok").doc(await lenyomat(masik.diakToken)).get()).exists, true);
  assert.equal((await csDiakok()).length, 1);
  assert.equal(await kodja(() => logika.csoportDiakTorlesLogika(firestore, "tanar-uid", { csoportId: "csp", diakId })), "csoport_diak_nincs");
  await csoportTorles();
});

test("csoport törlése: diákok, beadások (értékeléssel) és a csoport linkjei törlődnek; a feladat, a más csoport és a sima link marad", async () => {
  const l1 = await csoportosLink();
  const a = await beadas(l1.token, { becenev: "Peti" });
  const aRef = firestore.collection("beadasok").doc(await lenyomat(a.diakToken));
  await aRef.collection("ertekeles").doc("ai").set({ diak_szoveg: "x" });
  await beadas(l1.token, { becenev: "Anna" });
  const masCs = await csoportosLink("masik");
  const marad = await beadas(masCs.token, { becenev: "Peti" });
  const sima = await diakLink();
  const simaBeadas = await beadas(sima.token, { becenev: "Bori" });

  assert.equal(await kodja(() => logika.csoportTorlesLogika(firestore, "masik-tanar", { csoportId: "csp" })), "csoport_nincs");
  await aRef.update({ statusz: "sorban" });
  assert.equal(await kodja(() => logika.csoportTorlesLogika(firestore, "tanar-uid", { csoportId: "csp" })), "csoport_feldolgozas_alatt");
  assert.equal((await firestore.collection("linkek").doc(l1.linkId).get()).data().lezarva, false, "elutasításkor a link sem zárul le");
  await aRef.update({ statusz: "javitva" });

  assert.deepEqual(await logika.csoportTorlesLogika(firestore, "tanar-uid", { csoportId: "csp" }), { torolve: true, beadasok: 2, linkek: 1 });
  const cs = firestore.collection("csoportok").doc("csp");
  assert.equal((await cs.get()).exists, false);
  assert.equal((await cs.collection("diakok").get()).size, 0);
  assert.equal((await cs.collection("becenevek").get()).size, 0);
  assert.equal((await aRef.get()).exists, false);
  assert.equal((await aRef.collection("ertekeles").get()).size, 0);
  assert.equal((await firestore.collection("linkek").doc(l1.linkId).get()).exists, false);
  assert.equal((await firestore.collection("linkek").doc(l1.linkId).collection("becenevek").get()).size, 0);
  assert.equal(await kodja(() => beadas(l1.token, { becenev: "Új" })), "link_ervenytelen", "a csoport linkjén nem lehet többé beadni");
  assert.equal((await firestore.collection("feladatok").doc("df1").get()).exists, true, "a feladat marad");
  assert.equal((await firestore.collection("beadasok").doc(await lenyomat(marad.diakToken)).get()).exists, true);
  assert.equal((await firestore.collection("beadasok").doc(await lenyomat(simaBeadas.diakToken)).get()).exists, true);
  assert.equal((await firestore.collection("linkek").doc(masCs.linkId).get()).exists, true);
  assert.equal((await csDiakok("masik")).length, 1);
  await csoportTorles("masik");
});

// ══════════════════════════════════════════
// FELADAT TÖRLÉSE (feladatTorles, 2026-12-08, audit X-3 / WR-4) – a szerver mindenestül törli
// ══════════════════════════════════════════

/** Storage-bucket helyett: a törölt utakat jegyzi. */
const kamuBucket = () => {
  const torolt = [];
  return { torolt, file: (path) => ({ delete: async (opt) => { assert.deepEqual(opt, { ignoreNotFound: true }); torolt.push(path); } }) };
};
const LAP = "feladatlapok/tanar-uid/123_level.pdf";
const elemzesRef = (id = "df1") => firestore.collection("feladatok").doc(id).collection("elemzes").doc("osszegzes");
const csoportLink = async (feladatId) => logika.linkInditasLogika(firestore, "tanar-uid", { feladatId, csoportId: "csp" });

test("feladat törlése: beadások (értékeléssel), linkek, foglalások, elemzés, csak itt beadó csoport-diák és a feladatlap törlődik", async () => {
  const lap = { feladatlap: { path: LAP, url: "https://x" } };
  const cs = await csoportosLink();                                     // df1, csoport: csp
  await firestore.collection("feladatok").doc("df1").update(lap);
  const sima = await logika.linkInditasLogika(firestore, "tanar-uid", { feladatId: "df1" });
  await firestore.collection("feladatok").doc("df2").set({ tanar_id: "tanar-uid", cim: "Másik", aktiv: true, rubrika: {} });
  const masikLink = await csoportLink("df2");

  const peti = await beadas(cs.token, { becenev: "Peti" });             // csak ennél a feladatnál
  const anna = await beadas(cs.token, { becenev: "Anna" });             // a másik feladatnál is
  const annaMasik = await beadas(masikLink.token, { becenev: "Anna" });
  const bori = await beadas(sima.token, { becenev: "Bori" });
  const petiRef = firestore.collection("beadasok").doc(await lenyomat(peti.diakToken));
  await petiRef.collection("ertekeles").doc("ai").set({ diak_szoveg: "AI" });
  await petiRef.collection("ertekeles").doc("tanari").set({ szoveg: "Tanár" });
  await elemzesRef().set({ tipushibak: [{ pelda: "I goed home" }], generalva: new Date() });
  const petiId = (await beadasAdat(peti.diakToken)).csoport_diak_id;
  const annaId = (await beadasAdat(anna.diakToken)).csoport_diak_id;
  const csRef = firestore.collection("csoportok").doc("csp");

  const bucket = kamuBucket();
  assert.deepEqual(await logika.feladatTorlesLogika(firestore, "tanar-uid", { feladatId: "df1" }, { bucket }),
    { torolve: true, beadasok: 3, linkek: 3, csoportDiakok: 1, feladatlap: true }); // + a csoportosLink-en belüli diakLink linkje

  assert.equal((await firestore.collection("feladatok").doc("df1").get()).exists, false);
  assert.equal((await elemzesRef().get()).exists, false, "az osztályelemzés (diákidézetek) is törlődik");
  for (const t of [peti, anna, bori]) {
    assert.equal((await firestore.collection("beadasok").doc(await lenyomat(t.diakToken)).get()).exists, false);
  }
  assert.equal((await petiRef.collection("ertekeles").get()).size, 0, "az AI- és a tanári értékelés is");
  assert.equal((await firestore.collection("linkek").where("feladat_id", "==", "df1").get()).size, 0);
  for (const l of [cs, sima]) {
    assert.equal((await firestore.collection("linkek").doc(l.linkId).get()).exists, false);
    assert.equal((await firestore.collection("linkek").doc(l.linkId).collection("becenevek").get()).size, 0);
  }
  assert.deepEqual(bucket.torolt, [LAP]);
  assert.equal((await csRef.collection("diakok").doc(petiId).get()).exists, false, "csak itt adott be: törlődik");
  assert.equal((await csRef.collection("becenevek").doc("peti").get()).exists, false);
  assert.equal((await csRef.collection("diakok").doc(annaId).get()).exists, true, "a másik feladatnál is beadott: marad");
  assert.equal((await csRef.collection("becenevek").doc("anna").get()).exists, true);
  // a másik feladat, a linkje és a beadása érintetlen
  assert.equal((await firestore.collection("feladatok").doc("df2").get()).exists, true);
  assert.equal((await firestore.collection("linkek").doc(masikLink.linkId).get()).exists, true);
  assert.equal((await firestore.collection("beadasok").doc(await lenyomat(annaMasik.diakToken)).get()).exists, true);
  assert.equal(await kodja(() => beadas(cs.token, { becenev: "Új" })), "link_ervenytelen", "a törölt feladat linkjén nincs beadás");
  await csoportTorles();
});

test("feladat törlése: a másolat által is használt feladatlap marad, az utolsó hivatkozással törlődik", async () => {
  const lap = { feladatlap: { path: LAP, url: "https://x" } };
  await diakLink(lap);
  await firestore.collection("feladatok").doc("masolat").set({ tanar_id: "tanar-uid", cim: "Másolat", aktiv: true, rubrika: {}, ...lap });
  const bucket = kamuBucket();
  assert.equal((await logika.feladatTorlesLogika(firestore, "tanar-uid", { feladatId: "df1" }, { bucket })).feladatlap, false);
  assert.deepEqual(bucket.torolt, []);
  assert.equal((await logika.feladatTorlesLogika(firestore, "tanar-uid", { feladatId: "masolat" }, { bucket })).feladatlap, true);
  assert.deepEqual(bucket.torolt, [LAP]);
  // idegen útvonalat (más tanár mappája) nem töröl
  await diakLink({ feladatlap: { path: "feladatlapok/masik-tanar/1_x.pdf", url: "https://x" } });
  assert.equal((await logika.feladatTorlesLogika(firestore, "tanar-uid", { feladatId: "df1" }, { bucket })).feladatlap, false);
  assert.deepEqual(bucket.torolt, [LAP]);
});

test("feladat törlése: idegen tanár, ismeretlen és rossz azonosító elutasítva; értékelés alatt nem indul", async () => {
  const { token } = await diakLink();
  const { diakToken } = await beadas(token);
  await elemzesRef().set({ generalva: new Date() });
  assert.equal(await kodja(() => logika.feladatTorlesLogika(firestore, "masik-tanar", { feladatId: "df1" })), "nem_a_te_feladatod");
  assert.equal(await kodja(() => logika.feladatTorlesLogika(firestore, "tanar-uid", { feladatId: "nincs-ilyen" })), "feladat_nincs");
  for (const rossz of [undefined, "", "../x", 42, "a".repeat(129)]) {
    assert.equal(await kodja(() => logika.feladatTorlesLogika(firestore, "tanar-uid", { feladatId: rossz })), "feladat_id_kell", String(rossz));
  }
  const ref = firestore.collection("beadasok").doc(await lenyomat(diakToken));
  for (const statusz of ["sorban", "folyamatban"]) {
    await ref.update({ statusz });
    assert.equal(await kodja(() => logika.feladatTorlesLogika(firestore, "tanar-uid", { feladatId: "df1" })), "feladat_feldolgozas_alatt", statusz);
  }
  const f = await firestore.collection("feladatok").doc("df1").get();
  assert.equal(f.exists, true);
  assert.equal(f.data().aktiv, true, "elutasításkor a feladat nyitva marad");
  assert.equal((await ref.get()).exists, true);
  assert.equal((await elemzesRef().get()).exists, true);
  await ref.update({ statusz: "hiba" });
  assert.equal((await logika.feladatTorlesLogika(firestore, "tanar-uid", { feladatId: "df1" })).torolve, true, "bucket nélkül is fut");
  assert.equal((await ref.get()).exists, false);
  assert.equal((await elemzesRef().get()).exists, false);
});

test("takarítás: az osztályelemzés törlődik, ha 12 hónapnál régebbi, árva vagy már nincs beadása; a friss, beadásos marad", async () => {
  for (const d of (await firestore.collectionGroup("elemzes").get()).docs) await d.ref.delete();
  const most = Date.now();
  const feladat = (id) => firestore.collection("feladatok").doc(id).set({ tanar_id: "tanar-uid", cim: id, aktiv: true, rubrika: {} });
  const beadasa = (id) => firestore.collection("beadasok").doc(`b-${id}`).set({ tanar_id: "tanar-uid", feladat_id: id, statusz: "elkuldve", letrehozva: new Date(most - 10 * NAP) });
  await feladat("regi"); await beadasa("regi");
  await feladat("friss"); await beadasa("friss");
  await feladat("ures");
  await elemzesRef("regi").set({ generalva: new Date(most - 400 * NAP) });
  await elemzesRef("friss").set({ generalva: new Date(most - 10 * NAP) });
  await elemzesRef("ures").set({ generalva: new Date(most - 10 * NAP) });
  await elemzesRef("arva").set({ generalva: new Date(most - 10 * NAP) });   // a feladat dokumentuma nincs meg

  const r = await logika.takaritasLogika(firestore, { most });
  assert.equal(r.elemzesek, 3);
  assert.equal((await elemzesRef("regi").get()).exists, false, "12 hónapnál régebbi");
  assert.equal((await elemzesRef("arva").get()).exists, false, "árva (kliensről törölt feladat)");
  assert.equal((await elemzesRef("ures").get()).exists, false, "nincs már beadása");
  assert.equal((await elemzesRef("friss").get()).exists, true);
  assert.equal((await firestore.collection("feladatok").doc("regi").get()).exists, true, "a feladat maga marad");
  await elemzesRef("friss").delete();
});
