import { useCallback, useSyncExternalStore } from 'react';
import { useSnackbar } from '../../design-system';
import { useTranslation } from '../../hooks/useTranslation';

/**
 * Eliminar sense preguntar: desapareix a l'instant i es pot desfer. El servidor no en sap res
 * fins que passa el temps, i si l'app es tanca abans, no s'elimina: l'error sempre és conservador.
 */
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

/** El que s'acaba d'eliminar i encara es pot desfer: no s'ha de veure enlloc. */
export const useHiddenIds = () => useSyncExternalStore(subscribe, () => hidden, () => hidden);

/** Desfà una eliminació que encara no s'ha enviat. */
const restore = (id: string) => {
  clearTimeout(timers.get(id));
  timers.delete(id);
  change((next) => next.delete(id));
};

export function useUndoableRemoval() {
  const { t } = useTranslation();
  const { show } = useSnackbar();
  const ids = useHiddenIds();
  const remove = useCallback((id: string, text: string, action: () => Promise<unknown>) => {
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
