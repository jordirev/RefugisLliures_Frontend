import { useCallback, useSyncExternalStore } from 'react';
import { useSnackbar } from '../../design-system';
import { useTranslation } from '../../hooks/useTranslation';

export const UNDO_MS = 5000;
const timers = new Map<string, ReturnType<typeof setTimeout>>();
let hidden: ReadonlySet<string> = new Set();
const listeners = new Set<() => void>();
const change = (edit: (next: Set<string>) => void) => {
  const next = new Set(hidden);
  edit(next);
  hidden = next;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useHiddenIds = () => useSyncExternalStore(subscribe, () => hidden, () => hidden);

const restore = (id: string): boolean => {
  const timer = timers.get(id);
  if (!timer) return false;
  clearTimeout(timer);
  timers.delete(id);
  change((next) => next.delete(id));
  return true;
};

export function useUndoableRemoval() {
  const { t } = useTranslation();
  const { show } = useSnackbar();
  const ids = useHiddenIds();
  const remove = useCallback((id: string, text: string, action: () => Promise<unknown>) => {
    if (hidden.has(id)) return;
    change((next) => next.add(id));
    timers.set(id, setTimeout(() => {
      timers.delete(id);
      void action()
        .catch(() => show(t('ds.submitFailed'), undefined, 'warning'))
        .finally(() => change((next) => next.delete(id)));
    }, UNDO_MS));
    show(text, () => restore(id));
  }, [show, t]);
  return { hidden: ids, remove, restore };
}
