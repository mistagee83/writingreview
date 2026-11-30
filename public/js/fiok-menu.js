// ══════════════════════════════════════════════════════
// A hub közös fiókmenüje a felső sáv jobb sarkában (2026-11-30)
//
// Tulajdonosi szabály: minden app jobb felső sarkában az avatár, rajta keresztül a felhasználói menü
// (név, e-mail, „Your account”, „Settings” a hubon, „Sign out”); a kilépés az app landingjére (/) visz.
// A menüt és a szövegeit (angolul) a ./hub/account-menu.js adja – a hub shared/account-menu.js másolata
// (scripts/hub-masolat.mjs). Ez váltotta a régi „Tanár | Név” feliratot, a kis avatárt és a Kilépés gombot.
//
// Az avatár a hub users/{uid}.avatar mezője (a hub /account → Settings → Your picture állítja; a saját
// dokumentumot a hub rules szerint a felhasználó olvashatja). Nincs vagy ismeretlen → monogram.
// ══════════════════════════════════════════════════════

import { auth, db, doc, getDoc, signOut } from "./firebase-config.js";
import { mountAccountMenu } from "./hub/account-menu.js";

/** A WR landingje (nyitóoldal): kilépés után ide. */
export const LANDING = "/";

export async function fiokMenu(user, profil) {
  // A hely a lapok felső sávjában van (<div class="fiok-menu-hely">, a .topbar-right utolsó eleme), így a nyelv-
  // és a színválasztó, valamint a bemutató gombja mindig elé kerül, a menü a jobb sarokban marad.
  const slot = document.querySelector(".topbar .fiok-menu-hely");
  if (!slot || slot.childElementCount) return;

  const menu = mountAccountMenu(slot, {
    user: { displayName: profil?.nev || user.displayName, email: user.email },
    avatar: null,
    signOut: () => signOut(auth),
    landingUrl: LANDING
  });

  try {
    const snap = await getDoc(doc(db, "users", user.uid));
    const avatar = snap.exists() ? snap.data().avatar : null;
    if (avatar) menu.setAvatar(avatar);
  } catch (e) {
    console.warn("A hub-profil (avatár) nem olvasható:", e);
  }
}
