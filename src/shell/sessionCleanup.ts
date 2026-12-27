import AsyncStorage from '@react-native-async-storage/async-storage';
import { forgetPending } from '../features/entry/useEmailVerification';
import { forgetRefugeDraft } from '../features/proposals/savedDraft';
import { mediaRepository, pushRepository, sessionRepository } from '../repositories';

/** El que un compte deixa en memòria no l'ha de trobar el següent que entri en aquest telèfon. */
export function startSessionCleanup(): () => void {
  // Una versió de proves hi desava les llistes de preferits i visitats: sense connexió només hi ha d'haver el que es baixa
  void AsyncStorage.multiRemove(['@refugis_favourites', '@refugis_visited']).catch(() => undefined);
  // Fotos triades l'última vegada que es va obrir l'app
  mediaRepository.clearPicked();
  let last: string | null = null;
  return sessionRepository.onChange((user) => {
    if (user?.emailVerified) forgetPending();
    const uid = user?.uid ?? null;
    if (last && last !== uid) {
      forgetRefugeDraft();
      mediaRepository.clearPicked();
    }
    // Sense sessió també: si en tancar-la no hi havia connexió, encara no s'havia pogut fer
    if (!uid || (last && last !== uid)) pushRepository.forget().catch(() => undefined);
    last = uid;
  });
}
