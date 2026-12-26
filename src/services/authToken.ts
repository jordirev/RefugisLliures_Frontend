import { auth, signOut } from './firebase';

/** Codis de Firebase que indiquen que la sessió persistida ja no és vàlida (revocada, compte esborrat/inhabilitat) */
const INVALID_SESSION_CODES = ['auth/user-token-expired', 'auth/user-disabled', 'auth/user-not-found', 'auth/invalid-user-token'];

export async function getAuthToken(forceRefresh = false): Promise<string | null> {
  try {
    return (await auth.currentUser?.getIdToken(forceRefresh)) ?? null;
  } catch (error: any) {
    console.error('Error obtenint token d\'autenticació:', error);
    if (INVALID_SESSION_CODES.includes(error?.code)) await signOut(auth).catch(() => undefined);
    return null;
  }
}
