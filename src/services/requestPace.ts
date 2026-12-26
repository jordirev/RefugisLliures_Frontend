/**
 * Ritme de les lectures quan el servidor diu que n'hi ha massa.
 *
 * Baixar una zona del mapa són centenars de lectures seguides. Després d'un 429 que es resol en pocs segons, totes fan
 * cua i surten d'una en una, una mica més a poc a poc del que el servidor permet: així s'acaben totes, i el servidor no
 * confon l'app amb un robot (qui insisteix sense esperar queda bloquejat).
 */
const SPACING_MS = 600;
/** Quanta estona es manté la cua després de l'últim 429. */
const CALM_MS = 60_000;
/** Si cal esperar més, val més dir-ho que deixar la pantalla carregant. */
const MAX_WAIT_S = 5;

let nextAt = 0;
let pacedUntil = 0;

export const requestPace = {
  /** Espera torn. De seguida, si fa estona que no hi ha cap 429. */
  async turn(): Promise<void> {
    const now = Date.now();
    if (now >= pacedUntil) return;
    const at = Math.max(now, nextAt);
    nextAt = at + SPACING_MS;
    if (at > now) await new Promise<void>((resolve) => { setTimeout(resolve, at - now); });
  },
  /** El servidor ha dit que cal esperar. Torna si val la pena esperar-se i tornar-hi. */
  slowDown(retryAfter: unknown): boolean {
    if (typeof retryAfter !== 'number' || retryAfter > MAX_WAIT_S) return false;
    const now = Date.now();
    pacedUntil = now + CALM_MS;
    nextAt = Math.max(nextAt, now + retryAfter * 1000);
    return true;
  },
  reset() { nextAt = 0; pacedUntil = 0; },
};
