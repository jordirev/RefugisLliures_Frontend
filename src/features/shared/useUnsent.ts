import { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useTranslation } from '../../hooks/useTranslation';
import { onOutboxChange, unsent, type OutboxJob, type Unsent } from './outbox';

const ALL = () => true;

export function useUnsent(wanted: (job: OutboxJob) => boolean = ALL): readonly Unsent[] {
  const [items, setItems] = useState<readonly Unsent[]>([]);
  useEffect(() => {
    let isActive = true;
    const load = () => void unsent().then((next) => { if (isActive) setItems(next.reverse()); });
    load();
    const stop = onOutboxChange(load);
    return () => { isActive = false; stop(); };
  }, []);
  return items.filter((item) => wanted(item.job));
}

export function useQueuedText() {
  const { t } = useTranslation();
  const { firebaseUser } = useAuth();
  return t(firebaseUser ? 'state.queued' : 'state.queuedNoSession');
}
