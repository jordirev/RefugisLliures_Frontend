import { createContext, useCallback, useContext, useEffect, useRef } from 'react';
import { Platform, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance, type ViewInstance } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { duration, spacing } from '../tokens';

type Reveal = (node: ViewInstance | null) => void;
const RevealContext = createContext<Reveal | null>(null);
export const RevealProvider = RevealContext.Provider;
export const useReveal = () => useContext(RevealContext);

export const KeyboardContext = createContext(false);

/** iOS encongeix la pantalla a poc a poc mentre puja el teclat; Android, de cop. */
const KEYBOARD_SETTLES = Platform.OS === 'ios' ? 260 : 80;

export function useRevealWhileTyping(focused: boolean) {
  const field = useRef<ViewInstance>(null);
  const reveal = useReveal();
  const typing = useContext(KeyboardContext) && focused;
  useEffect(() => {
    if (!typing) return undefined;
    const timer = setTimeout(() => reveal?.(field.current), KEYBOARD_SETTLES);
    return () => clearTimeout(timer);
  }, [typing, reveal]);
  return field;
}

export function useRevealOnOpen(open: boolean) {
  const row = useRef<ViewInstance>(null);
  const reveal = useReveal();
  const wasOpen = useRef(open);
  useEffect(() => {
    if (wasOpen.current === open) return undefined;
    wasOpen.current = open;
    if (!open) return undefined;
    const timer = setTimeout(() => reveal?.(row.current), duration.foldAway);
    return () => clearTimeout(timer);
  }, [open, reveal]);
  return row;
}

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
