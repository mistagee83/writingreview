// ══════════════════════════════════════════════════════
// WritingReview – közös auth + szerepkör kapu
//
// Minden védett (tanári) oldal ezt használja. Szerep: "tanar", vagy "nincs"
// (nincs tanári jog). Diák szerep és diákoldal 2026-11-12 óta nincs.
//
// Használat a védett oldalakon:
//   import { vedettOldal } from './js/guard.js';
//   const { user, profil } = await vedettOldal('tanar');
// ══════════════════════════════════════════════════════

import { auth, db, doc, getDoc, onAuthStateChanged, signOut } from "./firebase-config.js";
import { datumSzoveg, t } from "./i18n.js";
import { temaAlkalmaz } from "./tema.js";

export const BELEPO_OLDAL = "belepes.html";

const KEZDOLAP = {
  tanar: "tanar.html"
};

/**
 * Kilépés – a topbar "Kilépés" gombja ezt hívja (window.logout).
 */
export async function kilepes() {
  try {
    await signOut(auth);
  } finally {
    // replace(), hogy a "vissza" gomb ne dobjon vissza a védett oldalra
    window.location.replace(BELEPO_OLDAL);
  }
}
window.logout = kilepes;

/**
 * Védett oldal kapuja.
 *
 * A szerepkört a token custom claim-jéből olvassa – ugyanabból, amit a
 * Firestore szabályok és a Cloud Functionök is látnak. A felhasznalok
 * dokumentum szerep mezője csak megjelenítési tükör.
 *
 * - nincs belépve             → irány a belépő oldal
 * - nincs (friss) hozzájárulás → a hub közös modálja itt kéri (Privacy/Terms); elutasításnál kijelentkeztet → belépő oldal
 * - nincs Firestore profil    → kiléptetés + belépő oldal
 * - nincs tanári jog          → irány a belépő oldal (ott a megerősítés / magyarázat)
 * - tükör tanár / claim nem   → magyarázó üzenet, nem néma átirányítás
 * - minden rendben            → UI megjelenítése, majd { user, profil, szerep }
 *
 * @param {'tanar'} elvartSzerep
 * @param {{admin?: boolean}} [opciok] admin: true → admin claim is kell
 * @returns {Promise<{user: object, profil: object, szerep: string, admin: boolean}>}
 */
export function vedettOldal(elvartSzerep, opciok = {}) {
  return new Promise((resolve) => {
    onAuthStateChanged(auth, async (user) => {
      if (!user) {
        window.location.replace(BELEPO_OLDAL);
        return;
      }

      // A hozzájárulás (a hub közös belépő-modálja, 2026-11-30): a Privacy/Terms frissítése után a már belépett
      // tanárt is itt, a tanári felület előtt kérdezi meg. Elutasításnál a modál már kijelentkeztetett.
      // Dinamikus import: a diákoldalak (iras, visszajelzes) is betöltik a guard.js-t az esc miatt, nekik nem kell.
      let rendben;
      try {
        const { belepoModal } = await import("./belepo-modal.js");
        rendben = await belepoModal.guard(user);
      } catch (e) {
        console.error("Hozzájárulás-ellenőrzési hiba:", e);
        hibaKijelzes(t("kozos.belepes_betoltes_hiba"));
        return;
      }
      if (!rendben) {
        window.location.replace(BELEPO_OLDAL);
        return;
      }

      let profil;
      try {
        const snap = await getDoc(doc(db, "felhasznalok", user.uid));
        if (!snap.exists()) {
          // Auth-fiók van, profil nincs – nincs mit engedélyezni
          await signOut(auth);
          window.location.replace(BELEPO_OLDAL);
          return;
        }
        profil = snap.data();
      } catch (e) {
        // Hálózati vagy security-rules hiba: ne dobjuk ki a felhasználót
        // egy néma átirányítással, mondjuk meg neki, mi történt.
        console.error("Profil betöltési hiba:", e);
        hibaKijelzes("Nem sikerült betölteni a profilod. Töltsd újra az oldalt.");
        return;
      }

      // A JOGOSULTSÁGOT A CLAIM ADJA, nem a Firestore-mező.
      // A felhasznalok.szerep csak megjelenítési tükör – ha abból
      // indulnánk ki, a felhasználó teljes tanári felületet kapna,
      // amin utána minden művelet "permission-denied"-del elhasal.
      let { szerep, admin } = await claimok(user, false);

      // Ha a tükör mást mond, mint a claim, a token valószínűleg elavult
      // (pl. épp most állították át a szerepet) – egyszer frissítjük.
      // MINDKÉT jelzőt nézzük: az admin jog önmagában is változhat, és
      // e nélkül a menüpont csak a token lejárta után jelenne meg.
      // Csak akkor hasonlítunk, ha a tükörben VAN érték: a hiányzó mező
      // "nincs információ", nem "eltérés". Régebbi profiloknál nincs
      // admin mező – e nélkül minden oldalbetöltés feleslegesen
      // újrakérné a tokent.
      const szerepEltero = profil.szerep && profil.szerep !== szerep;
      const adminEltero = typeof profil.admin === "boolean" && profil.admin !== admin;
      if (szerepEltero || adminEltero) {
        ({ szerep, admin } = await claimok(user, true));
      }

      // Admin-oldal: a szerep önmagában nem elég
      if (opciok.admin && !admin) {
        // Lehet, hogy csak elavult a token – egy frissítés még belefér
        ({ szerep, admin } = await claimok(user, true));
        if (!admin) {
          hibaKijelzes(
            "Ehhez az oldalhoz admin jogosultság kell. Ha most kaptad meg, " +
            "lépj ki és be újra."
          );
          return;
        }
      }

      if (szerep !== elvartSzerep) {
        // Beállítási hiba: a tükör szerint tanár, a claim szerint nem.
        // Ilyenkor NE irányítsunk át némán – mondjuk meg, mi a teendő.
        if (profil.szerep === "tanar" && szerep !== "tanar") {
          hibaKijelzes(
            "A fiókod a Firestore-ban tanárként szerepel, de a jogosultság " +
            "(token-claim) nincs beállítva. A functions könyvtárból futtasd: " +
            `node scripts/szerep.mjs ${user.email} tanar — majd lépj be újra.`
          );
          return;
        }
        window.location.replace(KEZDOLAP[szerep] || BELEPO_OLDAL);
        return;
      }

      // A tanári felület színtémája a profilból (a szerver az igazság)
      if (szerep === "tanar") temaAlkalmaz(profil.tema);

      megjelenit(user, profil);

      // A hubon választott avatár a név előtt (users/{uid}.avatar). Dinamikus import: hibája ne akadályozza a belépést.
      import("./avatar-fejlec.js")
        .then((m) => m.avatarFejlec(user, profil))
        .catch((e) => console.warn("Az avatár nem jelent meg:", e));

      // Fejléc-navigáció: vissza gomb és a márkanév mint főoldal-link.
      // Telefonon az oldalsáv rejtve van, telepített appban pedig a
      // böngésző vissza gombja sincs – e nélkül nincs navigáció.
      import("./fejlec.js")
        .then((m) => m.fejlecBeallit({ szerep }))
        .catch((e) => console.warn("A fejléc-navigáció nem indult el:", e));

      // A színválasztó lenyíló menüje a felső sávban (csak tanárnak). Dinamikus import: hibája ne akadályozza a belépést.
      if (szerep === "tanar") {
        import("./tema-menu.js")
          .then((m) => m.temaMenuBeallit({ profil }))
          .catch((e) => console.warn("A színválasztó nem indult el:", e));
      }

      // A bemutató (villanykörte a topbaron, első belépéskor menü) egy
      // helyen kapcsolódik be, nem öt lapon külön. Dinamikus import:
      // ha bármi hibája van, az ne akadályozza meg a belépést.
      import("./tura.js")
        .then((m) => m.turaBeallit({ szerep, user, profil }))
        .catch((e) => console.warn("A bemutató nem indult el:", e));

      // A service worker a belépő lapon is bejegyződik, de aki telepített
      // appból indul, az egyenesen ide érkezik – ilyenkor innen kell.
      import("./pwa.js")
        .then((m) => m.swRegisztracio())
        .catch((e) => console.warn("A service worker nem indult el:", e));

      resolve({ user, profil, szerep, admin });
    });
  });
}

/**
 * A szerepkör a token custom claim-jéből. Ugyanaz az érték, amit a
 * Firestore szabályok és a Cloud Functionök is látnak.
 *
 * @param {boolean} frissites true → kényszerített token-újrakérés
 *   (a claim csak új tokenben jelenik meg; szerepváltás után kell)
 * @returns {Promise<{szerep: 'tanar'|'nincs', admin: boolean}>} claim nélkül "nincs", a legkisebb jog
 */
async function claimok(user, frissites) {
  try {
    const token = await user.getIdTokenResult(frissites);
    return {
      szerep: token.claims.szerep || "nincs",
      admin: token.claims.admin === true
    };
  } catch (e) {
    console.error("Token olvasási hiba:", e);
    return { szerep: "nincs", admin: false };
  }
}

/** Betöltőképernyő le, kapuzott UI fel. */
function megjelenit(user, profil) {
  const nevEl = document.getElementById("user-name");
  if (nevEl) nevEl.textContent = profil.nev || user.email;

  const loading = document.getElementById("loading-screen");
  if (loading) loading.remove();

  document.querySelectorAll(".gated").forEach((el) => el.classList.remove("gated"));
}

function hibaKijelzes(szoveg) {
  const loading = document.getElementById("loading-screen");
  if (loading) loading.textContent = szoveg;
}

/** HTML-escape: a tiszta esc.js-ben él, innen továbbadva (a lapok innen importálják). */
export { esc } from "./esc.js";

/** Firestore Timestamp → dátum az aktuális nyelv formátumában. */
export function datum(ts) {
  return ts?.toDate ? datumSzoveg(ts.toDate()) : "–";
}
