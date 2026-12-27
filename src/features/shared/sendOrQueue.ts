import { serverStatus } from '../../services/serverStatus';
import { enqueue, hasNotArrived, settle, supersede, type OutboxJob } from './outbox';

/** Menys que el límit de `SubmitButton`: qui espera ha de veure que s'ha desat, no un error. */
const SLOW_MS = 11_000;
const SLOW = Symbol('slow');

/**
 * Envia ara o, si no pot arribar al servidor, ho desa per enviar-ho després. També amb mala cobertura, quan el telèfon
 * diu que té connexió i no en té, i amb el servidor caigut: tornar-ho a enviar no ho duplica (`idempotencyKeys.ts`).
 * `send` ha de tornar la resposta del servidor: si arriba tard, les fotos d'una experiència la necessiten.
 */
export async function sendOrQueue(job: OutboxJob, send: () => Promise<unknown>): Promise<'sent' | 'queued'> {
  if (await serverStatus.isUnreachable()) {
    await enqueue(job);
    return 'queued';
  }
  const work = send();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const slow = new Promise<typeof SLOW>((resolve) => { timer = setTimeout(() => resolve(SLOW), SLOW_MS); });
  try {
    if ((await Promise.race([work, slow])) === SLOW) {
      const id = await enqueue(job, true);
      // Si al final contesta, ja no cal tornar-ho a enviar
      work.then((answer) => settle(id, answer)).catch(() => undefined);
      return 'queued';
    }
  } catch (error) {
    if (!(await hasNotArrived(error))) throw error;
    await enqueue(job, true);
    return 'queued';
  } finally {
    clearTimeout(timer);
  }
  await supersede(job);
  return 'sent';
}
