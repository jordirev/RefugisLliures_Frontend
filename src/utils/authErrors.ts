/** Clau i18n del missatge que correspon a un codi d'error d'autenticació. */
export function authErrorKey(errorCode: string): string {
  switch (errorCode) {
    case 'auth/email-already-in-use':
      return 'auth.errors.emailInUse';
    case 'auth/invalid-email':
      return 'auth.errors.invalidEmail';
    case 'auth/operation-not-allowed':
      return 'auth.errors.operationNotAllowed';
    case 'auth/weak-password':
      return 'auth.errors.weakPassword';
    case 'auth/user-disabled':
      return 'auth.errors.userDisabled';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
    case 'auth/missing-password':
      return 'auth.errors.invalidCredentials';
    case 'auth/too-many-requests':
      return 'auth.errors.tooManyRequests';
    case 'auth/network-request-failed':
      return 'auth.errors.networkError';
    case 'GOOGLE_SIGNIN_NOT_AVAILABLE':
      return 'auth.errors.googleSigninNotAvailable';
    case 'auth/user-mismatch':
      return 'auth.errors.otherGoogleAccount';
    case 'delete_failed':
      return 'auth.errors.deleteFailed';
    case 'delete_unauthorized':
      return 'auth.errors.deleteUnauthorized';
    default:
      return 'auth.errors.generic';
  }
}

/** Firebase ha contestat, o la persona ha tirat enrere: l'error no té res a veure amb el nostre servidor. */
export const isAuthAnswer = (error: any): boolean =>
  error?.message === 'LOGIN_CANCELLED' || (String(error?.code).startsWith('auth/') && error.code !== 'auth/network-request-failed');

/** Error d'autenticació a text. Els errors propis (sense connexió, Google) porten el codi al missatge. Tirar enrere a Google no n'és cap: `null`. */
export const authErrorText = (t: (key: string) => string) => (error: any): string | null =>
  error?.message === 'LOGIN_CANCELLED' ? null : t(authErrorKey(error?.code ?? error?.message ?? ''));
