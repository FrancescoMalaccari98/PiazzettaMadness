// ─────────────────────────────────────────────────────────────
// Protezioni dell'ANTEPRIMA SPERIMENTALE su GitHub Pages.
// Attive solo nella build con VITE_PREVIEW=true (workflow .github/workflows/preview-pages.yml).
// In locale e nella build per Aruba questo codice non viene eseguito.
//
// 1. Sola lettura: qualsiasi richiesta che non sia GET/HEAD viene bloccata
//    prima di uscire dal browser (nessuna scrittura sul DB di produzione).
// 2. Le immagini restituite dall'API come "/img/..." sono relative al dominio
//    di produzione: su github.io le riscriviamo in URL assoluti.
// ─────────────────────────────────────────────────────────────

export const IS_PREVIEW = import.meta.env.VITE_PREVIEW === "true";

const API_ORIGIN = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

export function installPreviewGuards() {
  if (!IS_PREVIEW) return;
  const nativeFetch = window.fetch.bind(window);

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    if (method !== "GET" && method !== "HEAD") {
      console.warn(`[anteprima] richiesta ${method} bloccata: l'anteprima è in sola lettura`);
      throw new TypeError("Anteprima in sola lettura: richiesta di scrittura bloccata");
    }
    const res = await nativeFetch(input, init);
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const isApiJson = API_ORIGIN && url.startsWith(API_ORIGIN) && (res.headers.get("content-type") ?? "").includes("json");
    if (!isApiJson) return res;
    const text = await res.text();
    // copre sia "/img/..." sia la forma JSON con slash escapati "\/img\/..."
    const fixed = text.replace(/"(?:\\\/|\/)img(?:\\\/|\/)/g, `"${API_ORIGIN}/img/`);
    return new Response(fixed, { status: res.status, statusText: res.statusText, headers: res.headers });
  };

  // L'anteprima non deve essere indicizzata (contenuto duplicato del sito ufficiale)
  const meta = document.createElement("meta");
  meta.name = "robots";
  meta.content = "noindex, nofollow";
  document.head.appendChild(meta);
  document.title = `[Anteprima] ${document.title}`;
}
