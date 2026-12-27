import { useSyncExternalStore } from 'react';
import { serverStatus, type ServerState } from '../../services/serverStatus';

export const useServerState = (): ServerState => useSyncExternalStore(serverStatus.subscribe, serverStatus.get, serverStatus.get);
