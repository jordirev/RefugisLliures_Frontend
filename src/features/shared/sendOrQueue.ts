import { discard, enqueue, isNoNetwork, isOffline, supersede, type OutboxJob } from './outbox';

/** Menys que el límit de `SubmitButton`: qui espera ha de veure que s'ha desat, no un error. */
const SLOW_MS = 11_000;
const SLOW = Symbol('slow');

/**
 * Envia ara o, si no pot arribar al servidor, ho desa per enviar-ho després. També amb mala cobertura, quan el telèfon
 * diu que té connexió i no en té: tornar-ho a enviar no ho duplica (`idempotencyKeys.ts`).
 * Amb `orFail`, un tall és un error i no es desa: per a quan hi ha fotos, que la bústia no sap desar.
 */
export async function sendOrQueue(job: OutboxJob, send: () => Promise<unknown>, { orFail = false } = {}): Promise<'sent' | 'queued'> {
  if (await isOffline()) {
    await enqueue(job);
    return 'queued';
  }
  if (orFail) {
    await send();
    return 'sent';
  }
  const work = send();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const slow = new Promise<typeof SLOW>((resolve) => { timer = setTimeout(() => resolve(SLOW), SLOW_MS); });
  try {
    if ((await Promise.race([work, slow])) === SLOW) {
      const id = await enqueue(job, true);
      // Si al final contesta, ja no cal tornar-ho a enviar
      work.then(() => discard(id)).catch(() => undefined);
      return 'queued';
    }
  } catch (error) {
    if (!isNoNetwork(error)) throw error;
    await enqueue(job, true);
    return 'queued';
  } finally {
    clearTimeout(timer);
  }
  await supersede(job);
  return 'sent';
}
