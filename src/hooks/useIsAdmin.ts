import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { sessionRepository } from '../repositories';

export function useAdminState(): boolean | undefined {
  const { firebaseUser } = useAuth();
  const [isAdmin, setIsAdmin] = useState<boolean | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    setIsAdmin(firebaseUser ? undefined : false);
    if (!firebaseUser) return undefined;
    void sessionRepository.isAdmin()
      .catch(() => false)
      .then((admin) => {
        if (!cancelled) setIsAdmin(admin);
      });
    return () => {
      cancelled = true;
    };
  }, [firebaseUser]);

  return isAdmin;
}

export function useIsAdmin(): boolean {
  return useAdminState() === true;
}
