// Rilevamento WebGL prima di scaricare il chunk 3D. Owner: web-engineering.
// three >= r163 richiede WebGL2.
let cached: boolean | null = null;

export function hasWebGL(): boolean {
  if (cached !== null) return cached;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    cached = !!gl;
    // libera subito il contesto di prova (i browser ne concedono pochi)
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    cached = false;
  }
  return cached;
}
