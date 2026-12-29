import AsyncStorage from '@react-native-async-storage/async-storage';
import { forgetPending } from '../features/entry/useEmailVerification';
import { forgetRefugeDraft } from '../features/proposals/savedDraft';
import { forgetPendingRemovals } from '../features/shared/useUndoableRemoval';
import { mediaRepository, pushRepository, sessionRepository } from '../repositories';

export function startSessionCleanup(): () => void {
  void AsyncStorage.multiRemove(['@refugis_favourites', '@refugis_visited']).catch(() => undefined);
  mediaRepository.clearPicked();
  let last: string | null = null;
  return sessionRepository.onChange((user) => {
    if (user?.emailVerified) forgetPending();
    const uid = user?.uid ?? null;
    if (last && last !== uid) {
      forgetPendingRemovals();
      forgetRefugeDraft();
      mediaRepository.clearPicked();
    }
    if (!uid || (last && last !== uid)) pushRepository.forget().catch(() => undefined);
    last = uid;
  });
}
