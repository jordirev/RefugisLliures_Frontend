/** El servidor és petit: unes quantes peticions alhora, no totes de cop. */
const AT_ONCE = 3;

/** Fa la feina per a cada element, uns quants alhora. Si `work` torna `false`, ja no en comença cap més. */
export async function inParallel<T>(items: readonly T[], work: (item: T) => Promise<boolean | void>): Promise<void> {
  let next = 0;
  let isStopped = false;
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (!isStopped && next < items.length) {
      const item = items[next];
      next += 1;
      if ((await work(item)) === false) isStopped = true;
    }
  }));
}
