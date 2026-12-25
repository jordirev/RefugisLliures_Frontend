import { useEffect, useState } from 'react';
import { onOutboxChange, queuedRefuges, type QueuedRefuge } from '../shared/outbox';

/** Refugis escrits sense cobertura que encara no són al servidor. */
export function useQueuedRefuges(): readonly QueuedRefuge[] {
  const [items, setItems] = useState<readonly QueuedRefuge[]>([]);
  useEffect(() => {
    let isActive = true;
    const load = () => void queuedRefuges().then((next) => { if (isActive) setItems(next); });
    load();
    const stop = onOutboxChange(load);
    return () => { isActive = false; stop(); };
  }, []);
  return items;
}
