import { createContext, useCallback, useContext, useEffect, useRef } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent, ScrollViewInstance, ViewInstance } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { duration, spacing } from '../tokens';

type Reveal = (node: ViewInstance | null) => void;
const RevealContext = createContext<Reveal | null>(null);
export const RevealProvider = RevealContext.Provider;
/** Demana a la pantalla que ensenyi sencer el que s'acaba d'obrir. Fora d'un `Body` no n'hi ha. */
export const useReveal = () => useContext(RevealContext);

/** Quan el que es plega i es desplega s'obre, la pantalla l'ensenya sencer. Torna la referència que ha de portar. */
export function useRevealOnOpen(open: boolean) {
  const row = useRef<ViewInstance>(null);
  const reveal = useReveal();
  const wasOpen = useRef(open);
  useEffect(() => {
    if (wasOpen.current === open) return undefined;
    wasOpen.current = open;
    if (!open) return undefined;
    // Quan ja s'ha desplegat, i si n'hi havia un altre d'obert, quan ja s'ha plegat
    const timer = setTimeout(() => reveal?.(row.current), duration.foldAway);
    return () => clearTimeout(timer);
  }, [open, reveal]);
  return row;
}

/**
 * El que s'obre al final d'una pantalla creix cap avall, i quedaria sota la barra del sistema.
 * Puja just el que cal, sense que el títol del que s'ha obert surti per dalt.
 */
export function useRevealing(end: number) {
  const scroll = useRef<ScrollViewInstance>(null);
  const offset = useRef(0);
  const animated = !useReducedMotion();
  const latest = useRef({ end, animated });
  latest.current = { end, animated };
  const reveal = useCallback<Reveal>((node) => {
    scroll.current?.measureInWindow((_x, top, _width, height) => {
      node?.measureInWindow((_rowX, rowTop, _rowWidth, rowHeight) => {
        const hidden = rowTop + rowHeight + spacing.s12 - (top + height - latest.current.end);
        const room = rowTop - top - spacing.s12;
        const move = Math.min(hidden, room);
        if (move > 0) scroll.current?.scrollTo({ y: offset.current + move, animated: latest.current.animated });
      });
    });
  }, []);
  const track = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => { offset.current = event.nativeEvent.contentOffset.y; }, []);
  return { scroll, reveal, track };
}
