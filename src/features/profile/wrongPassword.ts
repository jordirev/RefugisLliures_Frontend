const WRONG_PASSWORD = ['auth/wrong-password', 'auth/invalid-credential', 'auth/missing-password'];
/** L'error és de la contrasenya: es diu al seu camp i no com un error de la pantalla. */
export const isWrongPassword = (error: any) => WRONG_PASSWORD.includes(error?.code);
