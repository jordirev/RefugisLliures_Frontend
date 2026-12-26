import type { SessionUser } from '../repositories/types';

/**
 * Té el correu comprovat? Firebase desmarca `emailVerified` quan s'afegeix una contrasenya a un compte de Google,
 * i tornar a entrar amb Google no ho recupera. Si el correu és el mateix del compte de Google, ja l'ha comprovat Google.
 */
export const hasVerifiedEmail = (user: Pick<SessionUser, 'email' | 'emailVerified' | 'providerData'> | null | undefined): boolean =>
  !!user && (user.emailVerified || !!user.providerData?.some(({ providerId, email }) => providerId === 'google.com' && !!email && email.toLowerCase() === user.email?.toLowerCase()));
