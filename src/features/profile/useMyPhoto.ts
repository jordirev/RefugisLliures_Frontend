import { useAuth } from '../../contexts/AuthContext';
import { useTranslation } from '../../hooks/useTranslation';
import { useDeleteAvatar } from '../../hooks/useUsersQuery';
import { useUndoableRemoval } from '../shared/useUndoableRemoval';

export function useMyPhoto() {
  const { t } = useTranslation();
  const { firebaseUser, backendUser, refreshUserData } = useAuth();
  const { hidden, remove, restore } = useUndoableRemoval();
  const { mutateAsync: deleteAvatar } = useDeleteAvatar();
  const uid = firebaseUser?.uid;
  const current = backendUser?.avatar_metadata;
  const photo = current && !hidden.has(current.key) ? current : null;
  return {
    photo,
    removePhoto: () => {
      if (!photo || !uid) return;
      remove(photo.key, t('editProfilePage.photoRemoved'), async () => {
        await deleteAvatar(uid);
        await refreshUserData();
      });
    },
    keepPhoto: () => {
      if (current) restore(current.key);
    },
  };
}
