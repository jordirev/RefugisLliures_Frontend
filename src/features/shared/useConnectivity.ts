import { useEffect, useState } from 'react';
import NetInfo from '@react-native-community/netinfo';

/** Cert quan el telèfon no té connexió. Mentre no se sap, es considera que en té. */
export function useIsOffline(): boolean {
  const [offline, setOffline] = useState(false);
  useEffect(() => NetInfo.addEventListener((state) => setOffline(state.isConnected === false)), []);
  return offline;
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
