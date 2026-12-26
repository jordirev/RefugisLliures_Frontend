import { useAuth } from '../../contexts/AuthContext';
import { sessionRepository } from '../../repositories';
import { hasVerifiedEmail } from '../../utils/verifiedSession';

let pending: { email: string; password: string } | null = null;
export const rememberPending = (email: string, password: string) => {
  pending = { email, password };
};
export const forgetPending = () => {
  pending = null;
};

export class NotVerifiedError extends Error {}

export function useEmailVerification() {
  const { login } = useAuth();
  const open = async () => {
    if (pending) await login(pending.email, pending.password);
    return sessionRepository.currentUser();
  };
  return {
    canCheck: pending !== null,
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
