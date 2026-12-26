import { useSyncExternalStore } from 'react';
import { serverStatus, type ServerState } from '../../services/serverStatus';

/** Si el servidor respon. Si no, diu si és ell o és que no hi ha internet. */
export const useServerState = (): ServerState => useSyncExternalStore(serverStatus.subscribe, serverStatus.get, serverStatus.get);
