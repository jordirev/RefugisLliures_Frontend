import { useEffect, useState } from 'react';
import NetInfo from '@react-native-community/netinfo';
import { useServerState } from './useServerState';

/** Cert quan el telèfon no té connexió, o té wifi però sense internet. Mentre no se sap, es considera que en té. */
export function useIsOffline(): boolean {
  const [offline, setOffline] = useState(false);
  const noInternet = useServerState() === 'offline';
  useEffect(() => NetInfo.addEventListener((state) => setOffline(state.isConnected === false)), []);
  return offline || noInternet;
}

/** Cert quan no es pot arribar al servidor, sigui per la connexió o per ell: es treballa amb el que hi ha al telèfon. */
export function useIsCutOff(): boolean {
  const isOffline = useIsOffline();
  return useServerState() === 'down' || isOffline;
}

/** Avisa quan torna la connexió. */
export function useReconnect(active: boolean, onReconnect: () => void) {
  useEffect(() => {
    if (!active) return undefined;
    let wasOffline = false;
    return NetInfo.addEventListener((state) => {
      if (state.isConnected === false) wasOffline = true;
      else if (state.isConnected && wasOffline) onReconnect();
    });
  }, [active, onReconnect]);
}
