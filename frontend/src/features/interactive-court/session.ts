// Memoria "intro già vista/saltata" per la sessione corrente. Owner: web-engineering.
// sessionStorage può lanciare (Safari privato, storage bloccato): si ripiega sulla memoria.
const KEY = "pm-court-intro-done";
let memoryDone = false;

export function isIntroDone(): boolean {
  if (memoryDone) return true;
  try {
    return window.sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function markIntroDone(): void {
  memoryDone = true;
  try {
    window.sessionStorage.setItem(KEY, "1");
  } catch {
    // resta valido il flag in memoria fino al prossimo reload
  }
}
