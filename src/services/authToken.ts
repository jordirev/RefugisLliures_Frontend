import { auth, signOut } from './firebase';

/** Codis de Firebase que indiquen que la sessió persistida ja no és vàlida (revocada, compte esborrat/inhabilitat) */
const INVALID_SESSION_CODES = ['auth/user-token-expired', 'auth/user-disabled', 'auth/user-not-found', 'auth/invalid-user-token'];

/**
 * El token de la sessió per cridar el backend, o null si no n'hi ha cap.
 * És en un mòdul a part perquè `apiClient` el necessita i `AuthService` necessita `apiClient`.
 *
 * @param forceRefresh - Si cal forçar la renovació del token
 */
export async function getAuthToken(forceRefresh = false): Promise<string | null> {
  try {
    return (await auth.currentUser?.getIdToken(forceRefresh)) ?? null;
  } catch (error: any) {
    console.error('Error obtenint token d\'autenticació:', error);
    // Sessió persistida invàlida (refresh token revocat, compte inhabilitat...): tancar-la
    if (INVALID_SESSION_CODES.includes(error?.code)) await signOut(auth).catch(() => undefined);
    return null;
  }
}
