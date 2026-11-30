// ══════════════════════════════════════════════════════
// WritingReview – a hub közös belépő-modálja (2026-11-30)
//
// A modál maga a hub shared/auth-modal.js-ének másolata (js/hub/auth-modal.js, node scripts/hub-masolat.mjs);
// itt csak a WR Auth-, Firestore- és Functions-példányával kötjük be. Egy példány: a belépő oldal (belepes.html)
// és a védett oldalak kapuja (guard.js) is ezt használja.
//
// - belepoModal.open({ mode: 'signin' | 'signup' }) – Sign in / Create account (Google, e-mail + jelszó, angolul)
// - belepoModal.guard(user) – a hozzájárulás (users/{uid}.consent a settings/legal verzióihoz mérve); false = nincs
//   belépve, vagy elutasította (a modál ilyenkor már kijelentkeztetett). A tanári jog (tanariRegisztracio) csak
//   ez UTÁN jöhet.
// ══════════════════════════════════════════════════════

import { auth, db, functions, fa, doc, getDoc, httpsCallable } from "./firebase-config.js";
import { createAuthModal } from "./hub/auth-modal.js";

async function olvas(ut) {
  const snap = await getDoc(doc(db, ut));
  return snap.exists() ? snap.data() : null;
}

/** A hub callable-jei (ugyanaz a mrashub-projekt és régió, mint a WR-éi) – ahogy a redeemSsoCode-ot is hívjuk. */
export const hubHivas = (nev, adat) => httpsCallable(functions, nev)(adat).then((r) => r.data);

export const belepoModal = createAuthModal({
  app: "writing-review",
  auth,
  fa,
  call: hubHivas,
  readUser: (uid) => olvas(`users/${uid}`),
  readLegal: () => olvas("settings/legal"),
  // a megerősítő levél mindig a belépő oldalra hoz vissza: ott jár az ajándék és ott kéri a tanári jogot
  verifyUrl: () => `${location.origin}/belepes.html?verified=1`
});
