import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { PATIENCE } from '../../services/serverStatus';
import { useIsOffline } from './useConnectivity';
import { useServerState } from './useServerState';

const ASK_AGAIN = 5_000;

/**
 * Mentre s'espera una cosa, es torna a demanar sense dir res. Només es dona per fallida si triga massa,
 * si no hi ha connexió o si ja se sap que el servidor no respon. En tornar a la pantalla es comença de nou.
 * `ask` rep `true` quan ho demana qui fa servir l'app: aleshores s'ha de deixar córrer la petició que hi hagués.
 */
export function usePatience(waiting: boolean, ask: (fresh: boolean) => void) {
  const offline = useIsOffline();
  const server = useServerState();
  const [late, setLate] = useState(false);
  const [round, setRound] = useState(0);
  const latest = useRef(ask);
  useEffect(() => { latest.current = ask; });
  useEffect(() => {
    if (!waiting) return undefined;
    const quiet = setInterval(() => latest.current(false), ASK_AGAIN);
    const limit = setTimeout(() => { clearInterval(quiet); setLate(true); }, PATIENCE);
    return () => { clearInterval(quiet); clearTimeout(limit); setLate(false); };
  }, [round, waiting]);
  const restart = useCallback(() => setRound((n) => n + 1), []);
  useFocusEffect(restart);
  const again = useCallback(() => { restart(); latest.current(true); }, [restart]);
  return { failed: waiting && (late || offline || server !== 'ok'), again };
}
