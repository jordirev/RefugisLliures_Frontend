const WRONG_PASSWORD = ['auth/wrong-password', 'auth/invalid-credential', 'auth/missing-password'];
export const isWrongPassword = (error: any) => WRONG_PASSWORD.includes(error?.code);
