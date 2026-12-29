import { useAuth } from '../../contexts/AuthContext';
import { sendPendingRemovals } from '../shared/useUndoableRemoval';

const PATIENCE_MS = 3000;

export function useSignOut() {
  const { logout } = useAuth();
  return async () => {
    await Promise.race([sendPendingRemovals(), new Promise((resolve) => setTimeout(resolve, PATIENCE_MS))]);
    await logout();
  };
}
