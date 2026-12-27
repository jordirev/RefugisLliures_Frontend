const AT_ONCE = 3;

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
