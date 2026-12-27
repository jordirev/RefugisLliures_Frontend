import { useAuth } from '../../contexts/AuthContext';
import { useTranslation } from '../../hooks/useTranslation';
import { useUser } from '../../hooks/useUsersQuery';

export function useAuthor(uid: string | undefined | null) {
  const { t } = useTranslation();
  const { firebaseUser, backendUser } = useAuth();
  const isMe = !!uid && uid === firebaseUser?.uid;
  const { data } = useUser(uid && !isMe ? uid : undefined);
  const user = isMe ? backendUser : data;
  return {
    isMe,
    isKnown: !!user?.username,
    name: user?.username ?? t('experience.someone'),
    avatar: { name: user?.username, uri: user?.avatar_metadata?.url, cacheKey: user?.avatar_metadata?.key },
  };
}
