import { useCallback, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { useSnackbar } from '../../design-system';
import { useTranslation } from '../../hooks/useTranslation';

export const UNDO_MS = 5000;
interface Removal { timer: ReturnType<typeof setTimeout>; run: () => Promise<boolean>; closeNotice?: () => void }
const pending = new Map<string, Removal>();
const sending = new Map<string, Promise<boolean>>();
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

const take = (id: string): Removal | undefined => {
  const removal = pending.get(id);
  if (!removal) return undefined;
  clearTimeout(removal.timer);
  pending.delete(id);
  removal.closeNotice?.();
  return removal;
};

const restore = (id: string): boolean => {
  if (!take(id)) return false;
  change((next) => next.delete(id));
  return true;
};

const send = (id: string): Promise<boolean> | undefined => {
  const removal = take(id);
  if (!removal) return undefined;
  const result = removal.run().finally(() => {
    sending.delete(id);
    change((next) => next.delete(id));
  });
  sending.set(id, result);
  return result;
};

export const sendPendingRemovals = () => Promise.all([...pending.keys()].map(send));
export const forgetPendingRemovals = () => [...pending.keys()].forEach(restore);
/** Cert si l'eliminació que s'estava enviant ha anat bé, o si no se n'enviava cap. */
export const removalSent = (id: string) => sending.get(id) ?? Promise.resolve(true);
export const sendRemovalNow = (id: string) => send(id) ?? removalSent(id);

/** En segon pla, Android atura els temporitzadors, i pot tancar l'app sense avisar. */
export function startSendingRemovals(): () => void {
  const listener = AppState.addEventListener('change', (state) => { if (state === 'background') void sendPendingRemovals(); });
  return () => listener.remove();
}

export function useUndoableRemoval() {
  const { t } = useTranslation();
  const { show } = useSnackbar();
  const ids = useHiddenIds();
  const remove = useCallback((id: string, text: string, action: () => Promise<unknown>) => {
    if (hidden.has(id)) return;
    change((next) => next.add(id));
    const run = async () => {
      try {
        await action();
        return true;
      } catch {
        show(t('ds.submitFailed'), undefined, 'warning');
        return false;
      }
    };
    pending.set(id, { timer: setTimeout(() => void send(id), UNDO_MS), run, closeNotice: show(text, () => restore(id), 'done', { stays: true }) });
  }, [show, t]);
  return { hidden: ids, remove, restore };
}
