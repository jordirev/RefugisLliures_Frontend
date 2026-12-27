import { useEffect, useState } from 'react';
import NetInfo from '@react-native-community/netinfo';
import { useServerState } from './useServerState';

export function useIsOffline(): boolean {
  const [offline, setOffline] = useState(false);
  const noInternet = useServerState() === 'offline';
  useEffect(() => NetInfo.addEventListener((state) => setOffline(state.isConnected === false)), []);
  return offline || noInternet;
}

export function useIsCutOff(): boolean {
  const isOffline = useIsOffline();
  return useServerState() === 'down' || isOffline;
}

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
