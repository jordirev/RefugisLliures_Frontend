import { forgetPending } from '../features/entry/useEmailVerification';
import { forgetRefugeDraft } from '../features/proposals/savedDraft';
import { sessionRepository } from '../repositories';

/** El que un compte deixa en memòria no l'ha de trobar el següent que entri en aquest telèfon. */
export function startSessionCleanup(): () => void {
  let last: string | null = null;
  return sessionRepository.onChange((user) => {
    if (user?.emailVerified) forgetPending();
    const uid = user?.uid ?? null;
    if (last && last !== uid) forgetRefugeDraft();
    last = uid;
  });
}
