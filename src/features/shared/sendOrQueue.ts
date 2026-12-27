import { serverStatus } from '../../services/serverStatus';
import { enqueue, hasNotArrived, settle, supersede, type OutboxJob } from './outbox';

const SLOW_MS = 11_000;
const SLOW = Symbol('slow');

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
