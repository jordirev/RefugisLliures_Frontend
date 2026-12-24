import { enqueue, isOffline, type OutboxJob } from './outbox';

/** Envia ara o, sense cobertura, ho desa per enviar-ho després. */
export async function sendOrQueue(job: OutboxJob, send: () => Promise<unknown>): Promise<'sent' | 'queued'> {
  if (await isOffline()) {
    await enqueue(job);
    return 'queued';
  }
  await send();
  return 'sent';
}
