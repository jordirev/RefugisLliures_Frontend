import { useAuth } from '../../contexts/AuthContext';
import { sessionRepository } from '../../repositories';
import { hasVerifiedEmail } from '../../utils/verifiedSession';

/**
 * Credencials de qui s'acaba de registrar, només en memòria i fins que entra.
 * El registre tanca la sessió fins que es verifica el correu, i tornar-les a demanar seria repetir la feina.
 */
let pending: { email: string; password: string } | null = null;
export const rememberPending = (email: string, password: string) => {
  pending = { email, password };
};
export const forgetPending = () => {
  pending = null;
};

export class NotVerifiedError extends Error {}

/** Façana de la verificació del correu: comprovar-la i tornar a enviar l'enllaç. */
export function useEmailVerification() {
  const { login } = useAuth();
  const open = async () => {
    if (pending) await login(pending.email, pending.password);
    return sessionRepository.currentUser();
  };
  return {
    canCheck: pending !== null,
    /** Entra si el correu ja està verificat; si no, falla amb `NotVerifiedError`. */
    confirm: async () => {
      const user = await open();
      if (hasVerifiedEmail(user)) {
        forgetPending();
        return;
      }
      await sessionRepository.signOut();
      throw new NotVerifiedError();
    },
    resend: async () => {
      await open();
      await sessionRepository.resendVerification();
      await sessionRepository.signOut();
    },
  };
}
