import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { sessionRepository } from '../repositories';

/** Com `useIsAdmin`, però `undefined` mentre encara no se sap: per no dir «no hi ha res» abans d'hora. */
export function useAdminState(): boolean | undefined {
  const { firebaseUser } = useAuth();
  const [isAdmin, setIsAdmin] = useState<boolean | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    // El que se sabia de l'usuari d'abans no val per al nou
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

/**
 * Indica si l'usuari actual és admin (claim `role` del token de Firebase).
 * Només afecta la UI (p. ex. mostrar el botó d'esborrar): l'autorització és del backend.
 */
export function useIsAdmin(): boolean {
  return useAdminState() === true;
}
