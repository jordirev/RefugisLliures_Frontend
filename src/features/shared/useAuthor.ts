import { useAuth } from '../../contexts/AuthContext';
import { useTranslation } from '../../hooks/useTranslation';
import { useUser } from '../../hooks/useUsersQuery';

/** Nom i foto de qui ha escrit alguna cosa. Un compte esborrat no té nom. */
export function useAuthor(uid: string | undefined | null) {
  const { t } = useTranslation();
  const { firebaseUser, backendUser } = useAuth();
  const isMe = !!uid && uid === firebaseUser?.uid;
  const { data } = useUser(uid && !isMe ? uid : undefined);
  const user = isMe ? backendUser : data;
  return {
    isMe,
    /** Fals mentre carrega o si el compte ja no existeix. */
    isKnown: !!user?.username,
    name: user?.username ?? t('experience.someone'),
    avatar: { name: user?.username, uri: user?.avatar_metadata?.url, cacheKey: user?.avatar_metadata?.key },
  };
}
