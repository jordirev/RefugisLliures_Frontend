import React, { useState } from 'react';
import { RefreshControl } from 'react-native';
import { useColors } from '../theme';

export type Reload = () => Promise<unknown>;

/** El `refreshControl` d'una llista: estirar avall la recarrega. `offset` el baixa si a dalt hi ha una capçalera. */
export function usePullToReload(reload: Reload | undefined, offset = 0) {
  const colors = useColors();
  const [reloading, setReloading] = useState(false);
  if (!reload) return undefined;
  const start = () => {
    setReloading(true);
    void reload().finally(() => setReloading(false));
  };
  return <RefreshControl refreshing={reloading} onRefresh={start} colors={[colors.accent]} tintColor={colors.accent} progressBackgroundColor={colors.surface} progressViewOffset={offset} />;
}
