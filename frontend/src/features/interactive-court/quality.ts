// Qualità grafica: stima iniziale dal dispositivo e limiti di DPR. Owner: web-engineering.
// L'adattamento a runtime (solo al ribasso) è in Experience.tsx con <PerformanceMonitor>.
import type { QualityLevel } from "./state/store";

export function initialQuality(): QualityLevel {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory; // assente su Safari/Firefox
  const cores = navigator.hardwareConcurrency || 4;
  const coarse = matchMedia("(pointer: coarse)").matches;

  if ((memory !== undefined && memory <= 2) || cores <= 2) return "low";
  // smartphone/tablet: mai "high" (batteria e temperatura)
  if (coarse) return memory !== undefined && memory <= 3 ? "low" : "medium";
  if (cores <= 4 || (memory !== undefined && memory <= 4)) return "medium";
  // finestre enormi (4K) costano molto in fill-rate
  if (window.innerWidth * window.innerHeight > 2560 * 1440) return "medium";
  return "high";
}

export function maxDpr(quality: QualityLevel, isTouch: boolean): number {
  if (quality === "low") return isTouch ? 1.25 : 1;
  if (quality === "medium") return 1.5;
  return isTouch ? 1.5 : 2;
}

export function lowerQuality(quality: QualityLevel): QualityLevel {
  return quality === "high" ? "medium" : "low";
}
