import {
  auth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithCredential,
  signOut,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged,
  GoogleAuthProvider,
  updatePassword,
  updateEmail,
  reauthenticateWithCredential,
  linkWithCredential,
  EmailAuthProvider,
  verifyBeforeUpdateEmail,
  fetchSignInMethodsForEmail
} from './firebase';
import type { FirebaseUser } from './firebase';

// Re-exportar el tipus FirebaseUser perquè estigui disponible per altres mòduls
export type { FirebaseUser };
import { UsersService, UserCreateData } from './UsersService';
import { authErrorKey } from '../utils/authErrors';
// Import condicional per Google Sign In - només disponible en builds natius
let GoogleSignin: any = null;
try {
  const googleSigninModule = require('@react-native-google-signin/google-signin');
  GoogleSignin = googleSigninModule.GoogleSignin;
} catch (error) {
  console.warn('Google Sign In no disponible - executant en Expo Go o sense configuració nativa');
}
import { FIREBASE_WEB_CLIENT_ID } from '@env';

/** Codis de Firebase que indiquen que la sessió persistida ja no és vàlida (revocada, compte esborrat/inhabilitat) */
const INVALID_SESSION_CODES = ['auth/user-token-expired', 'auth/user-disabled', 'auth/user-not-found', 'auth/invalid-user-token'];

export interface SignUpData {
  email: string;
  password: string;
  username: string;
  language: string;
  /** Data de naixement (YYYY-MM-DD) per a la comprovació d'edat mínima del backend */
  birthDate?: string;
}

export interface LoginData {
  email: string;
  password: string;
}

/**
 * Servei d'autenticació que integra Firebase Auth amb el backend
 */
export class AuthService {
  /**
   * Registra un nou usuari amb Firebase i el crea al backend
   * 
   * @param signUpData - Dades per registrar-se
   * @returns L'usuari de Firebase creat
   */
  static async signUp(signUpData: SignUpData): Promise<FirebaseUser> {
    try {
      // 1. Crear usuari a Firebase Auth
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        signUpData.email,
        signUpData.password
      );

      const firebaseUser = userCredential.user;

      // 2. Actualitzar el perfil de Firebase amb el nom d'usuari
      await updateProfile(firebaseUser, {
        displayName: signUpData.username
      });

      // 3. Obtenir el token d'autenticació
      const token = await firebaseUser.getIdToken();

      // 4. Crear l'usuari al backend (amb la data de naixement: el backend rebutja < 16 anys)
      const userData: UserCreateData = {
        username: signUpData.username,
        email: signUpData.email,
        language: signUpData.language,
      };
      if (signUpData.birthDate) {
        userData.birth_date = signUpData.birthDate;
      }

      let backendUser;
      try {
        backendUser = await UsersService.createUser(userData, token);
        // Si el servidor encara no coneix el basc, el compte es crea en català i l'app conserva l'idioma triat
        if (!backendUser && userData.language === 'eu') backendUser = await UsersService.createUser({ ...userData, language: 'ca' }, token);
      } catch (error: any) {
        // 403 underage (o error inesperat): s'esborra el compte de Firebase acabat de crear
        await firebaseUser.delete().catch((e: any) => console.error('Error esborrant l\'usuari de Firebase:', e));
        if (error?.code === 'underage') {
          const underage: any = new Error('UNDERAGE');
          underage.code = 'underage';
          throw underage;
        }
        throw error;
      }

      if (!backendUser) {
        // Si falla la creació al backend, eliminem l'usuari de Firebase
        await firebaseUser.delete();
        throw new Error('Error creant l\'usuari al backend');
      }

      // 5. Enviar email de verificació (després de crear l'usuari al backend, perquè no
      //    arribi un correu d'un compte que s'acaba esborrant)
      await sendEmailVerification(firebaseUser);

      // 6. Tancar la sessió perquè l'usuari hagi de fer login després de verificar el correu
      await signOut(auth);
      console.log('Sessió tancada després del registre. L\'usuari haurà de fer login després de verificar el correu.');

      return firebaseUser;
    } catch (error: any) {
      console.error('Error durant el registre:', error);
      throw error;
    }
  }

  /**
   * Inicia sessió amb email i contrasenya
   * 
   * @param loginData - Dades per iniciar sessió
   * @returns L'usuari de Firebase autenticat
   */
  static async login(loginData: LoginData): Promise<FirebaseUser> {
    try {
      const userCredential = await signInWithEmailAndPassword(
        auth,
        loginData.email,
        loginData.password
      );

      const firebaseUser = userCredential.user;

      return firebaseUser;
    } catch (error: any) {
      console.error('Error durant el login:', error);
      throw error;
    }
  }

  /**
   * Inicia sessió amb Google
   * Configura Google Sign In, obté les credencials i autentica amb Firebase
   * Si és un usuari nou, el crea al backend
   * 
   * @returns L'usuari de Firebase autenticat
   */
  static async loginWithGoogle(): Promise<FirebaseUser> {
    // Verificar si Google Sign In està disponible
    if (!GoogleSignin) {
      throw new Error('GOOGLE_SIGNIN_NOT_AVAILABLE');
    }
    
    try {
      // 1-4. Triar el compte: sempre surt el selector, encara que n'hi hagi un de recordat
      const idToken = await AuthService.getGoogleIdToken();

      // 5. Crear credencial de Firebase amb l'ID token de Google
      const googleCredential = GoogleAuthProvider.credential(idToken);

      // 6. Autenticar amb Firebase
      const userCredential = await signInWithCredential(auth, googleCredential);
      const firebaseUser = userCredential.user;

      // 7. Obtenir el token d'autenticació de Firebase
      const token = await firebaseUser.getIdToken();

      // 8. Verificar si l'usuari existeix al backend
      let backendUser = await UsersService.getUserByUid(firebaseUser.uid, token);

      // 9. Si no existeix, crear-lo al backend
      if (!backendUser) {
        console.log('Usuari nou de Google, creant al backend...');
        
        const userData: UserCreateData = {
          username: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Usuari',
          email: firebaseUser.email || '',
          language: 'ca', // Idioma per defecte, es pot canviar després
        };

        backendUser = await UsersService.createUser(userData, token);

        if (!backendUser) {
          console.error('Error creant l\'usuari al backend');
          // No eliminem l'usuari de Firebase perquè pot ser que ja existís
          // només mostrem l'error
        }
      }

      return firebaseUser;
    } catch (error: any) {
      // Tirar enrere no és cap error
      if (error.message !== 'LOGIN_CANCELLED') console.error('Error durant el login amb Google:', error);
      throw error;
    }
  }

  /**
   * Mostra el selector de comptes de Google i retorna l'ID token (sense autenticar amb Firebase)
   */
  private static configureGoogle(): void {
    GoogleSignin.configure({
      webClientId: FIREBASE_WEB_CLIENT_ID,
      offlineAccess: false,
    });
  }

  /** Obre el selector de comptes. Si l'usuari tira enrere, llança `LOGIN_CANCELLED`. */
  private static async chooseGoogleAccount() {
    const response = await GoogleSignin.signIn();
    // Des de la versió 13 de la llibreria, tirar enrere és una resposta i no un error
    if (response.type === 'cancelled') throw new Error('LOGIN_CANCELLED');
    return response;
  }

  private static async getGoogleIdToken(): Promise<string> {
    AuthService.configureGoogle();

    // Verificar disponibilitat de Google Play Services (només Android)
    await GoogleSignin.hasPlayServices();

    // Esborrar el compte recordat perquè sempre aparegui el selector de comptes
    try {
      await GoogleSignin.signOut();
    } catch (e) {
      console.warn("No s'ha pogut netejar el compte de Google anterior:", e);
    }

    const userInfo = await AuthService.chooseGoogleAccount();
    const { idToken } = userInfo.data || {};

    if (!idToken) {
      throw new Error("No s'ha pogut obtenir l'ID token de Google");
    }
    return idToken;
  }

  /**
   * Reautentica l'usuari actual abans d'una acció sensible (esborrar el compte).
   * La sessió és persistent, així que no n'hi ha prou amb estar "loguejat":
   * - Compte amb contrasenya: cal la contrasenya actual.
   * - Compte de Google: es torna a mostrar el selector de comptes.
   *
   * @param user - Usuari de Firebase actual
   * @param password - Contrasenya actual (només comptes email/contrasenya)
   */
  private static async reauthenticate(user: FirebaseUser, password?: string): Promise<void> {
    const usesPassword = user.providerData.some((p) => p.providerId === 'password');
    if (usesPassword) {
      if (!password || !user.email) {
        const error: any = new Error('PASSWORD_REQUIRED');
        error.code = 'auth/missing-password';
        throw error;
      }
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
      return;
    }

    if (!GoogleSignin) {
      throw new Error('GOOGLE_SIGNIN_NOT_AVAILABLE');
    }
    const idToken = await AuthService.getGoogleIdToken();
    await reauthenticateWithCredential(user, GoogleAuthProvider.credential(idToken));
  }

  /**
   * Indica si el compte actual necessita contrasenya per reautenticar-se
   */
  static currentUserUsesPassword(): boolean {
    return !!auth.currentUser?.providerData.some((p) => p.providerId === 'password');
  }

  /**
   * Tanca la sessió de l'usuari actual
   * Esborra la sessió persistida (Keystore/Keychain) i desvincula el compte de Google
   */
  static async logout(): Promise<void> {
    try {
      if (GoogleSignin) {
        // signOut necessita el client configurat (amb la sessió restaurada a l'arrencada no ho està)
        AuthService.configureGoogle();
        // Perquè el selector no recordi el compte; no ha de bloquejar el logout
        try {
          await GoogleSignin.signOut();
        } catch (e) {
          console.warn("No s'ha pogut tancar la sessió de Google:", e);
        }
      }
      await signOut(auth);
      console.log('Sessió tancada correctament');
    } catch (error: any) {
      console.error('Error tancant sessió:', error);
      throw error;
    }
  }

  /**
   * Envia un email per recuperar la contrasenya
   * 
   * @param email - Email de l'usuari
   */
  static async resetPassword(email: string): Promise<void> {
    try {
      await sendPasswordResetEmail(auth, email);
    } catch (error: any) {
      console.error('Error enviant email de recuperació:', error);
      throw error;
    }
  }

  /**
   * Reenvia l'email de verificació a l'usuari
   * 
   * @param user - Usuari de Firebase opcional. Si no es proporciona, s'utilitzarà auth.currentUser
   */
  static async resendVerificationEmail(user?: FirebaseUser): Promise<void> {
    try {
      const targetUser = user || auth.currentUser;
      if (!targetUser) {
        throw new Error('No hi ha cap usuari autenticat');
      }

      if (targetUser.emailVerified) {
        throw new Error('L\'email ja està verificat');
      }

      await sendEmailVerification(targetUser);
    } catch (error: any) {
      console.error('Error reenviant email de verificació:', error);
      throw error;
    }
  }

  /**
   * Obté el token d'autenticació de l'usuari actual
   * 
   * @param forceRefresh - Si cal forçar la renovació del token
   * @returns El token d'autenticació o null si no hi ha usuari
   */
  static async getAuthToken(forceRefresh: boolean = false): Promise<string | null> {
    try {
      const user = auth.currentUser;
      if (!user) {
        return null;
      }

      const token = await user.getIdToken(forceRefresh);
      return token;
    } catch (error: any) {
      console.error('Error obtenint token d\'autenticació:', error);
      // Sessió persistida invàlida (refresh token revocat, compte inhabilitat...): tancar-la
      if (INVALID_SESSION_CODES.includes(error?.code)) {
        await signOut(auth).catch(() => undefined);
      }
      return null;
    }
  }

  /**
   * Obté l'usuari actual de Firebase
   * 
   * @returns L'usuari de Firebase o null si no hi ha sessió activa
   */
  static getCurrentUser(): FirebaseUser | null {
    return auth.currentUser;
  }

  /**
   * Subscriu a canvis en l'estat d'autenticació
   * 
   * @param callback - Funció que s'executarà quan canviï l'estat
   * @returns Funció per cancel·lar la subscripció
   */
  static onAuthStateChange(callback: (user: FirebaseUser | null) => void): () => void {
    return onAuthStateChanged(auth, callback);
  }

  /**
   * Recarrega la informació de l'usuari actual (per verificar l'email)
   */
  static async reloadUser(): Promise<void> {
    try {
      const user = auth.currentUser;
      if (!user) {
        throw new Error('No hi ha cap usuari autenticat');
      }

      await user.reload();
      console.log('Informació d\'usuari recarregada. Email verificat:', user.emailVerified);
    } catch (error: any) {
      console.error('Error recarregant informació d\'usuari:', error);
      throw error;
    }
  }

  /**
   * Elimina el compte de l'usuari actual.
   * El backend esborra primer les dades i després el compte de Firebase Auth (`DELETE /users/{uid}/`);
   * el client NO crida `user.delete()`. Si el backend falla, no es toca res i es pot reintentar.
   * Requereix reautenticació (abans d'esborrar res, perquè no quedi un estat a mitges).
   *
   * @param password - Contrasenya actual (només comptes email/contrasenya)
   * @throws Error amb `code = 'delete_failed'` si el backend falla (5xx/xarxa, després d'un reintent; es pot tornar a provar)
   *         o `code = 'delete_unauthorized'` si respon 401/403 (cal tornar a iniciar sessió)
   */
  /** Espera abans de l'únic reintent automàtic del DELETE (ms). */
  static deleteRetryDelayMs = 1500;

  static async deleteAccount(password?: string): Promise<void> {
    try {
      const user = auth.currentUser;
      if (!user) {
        throw new Error('No hi ha cap usuari autenticat');
      }

      // 0. Reautenticar
      await AuthService.reauthenticate(user, password);

      // 1. Obtenir el token d'autenticació
      const token = await user.getIdToken();

      // 2. Demanar al backend que esborri dades i compte de Firebase.
      //    Si respon 5xx (o no hi ha xarxa) es reintenta un cop amb el mateix token: el DELETE és idempotent
      //    (després d'un 500 de Firebase les dades ja són esborrades i el reintent retorna 204).
      //    No es crida mai `user.delete()`/`signOut` abans del 204, o no es podria reintentar.
      let result = await UsersService.deleteUserWithStatus(user.uid);
      if (!result.ok && (result.status === null || result.status >= 500)) {
        await new Promise(resolve => setTimeout(resolve, AuthService.deleteRetryDelayMs));
        result = await UsersService.deleteUserWithStatus(user.uid);
      }
      if (!result.ok) {
        const unauthorized = result.status === 401 || result.status === 403;
        const error: any = new Error(unauthorized ? 'DELETE_UNAUTHORIZED' : 'DELETE_FAILED');
        error.code = unauthorized ? 'delete_unauthorized' : 'delete_failed';
        throw error;
      }

      // 3. El compte de Firebase ja no existeix: tancar la sessió local perquè s'esborri la sessió persistida
      try {
        await AuthService.logout();
      } catch (e) {
        // El compte ja s'ha esborrat; si falla el tancament local, el listener/getAuthToken netejaran la sessió
        console.warn("No s'ha pogut tancar la sessió local després d'esborrar el compte:", e);
      }

      console.log('Compte eliminat correctament (backend i Firebase)');
    } catch (error: any) {
      console.error('Error eliminant compte:', error);
      throw error;
    }
  }

  /**
   * Obté missatges d'error traduïts segons el codi d'error de Firebase
   * 
   * @param errorCode - Codi d'error de Firebase
   * @returns Clau de traducció per l'error
   */
  static getErrorMessageKey(errorCode: string): string {
    return authErrorKey(errorCode);
  }
  
  /**
   * Verifica si Google Sign In està disponible
   * 
   * @returns true si Google Sign In està disponible, false en cas contrari
   */
  static isGoogleSignInAvailable(): boolean {
    return GoogleSignin !== null;
  }

  /**
   * Canvia la contrasenya de l'usuari actual
   * Requereix reautenticació amb la contrasenya actual
   * 
   * @param currentPassword - Contrasenya actual
   * @param newPassword - Nova contrasenya
   */
  static async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    try {
      const user = auth.currentUser;
      if (!user || !user.email) {
        throw new Error('No hi ha cap usuari autenticat');
      }

      // 1. Reautenticar l'usuari amb la contrasenya actual
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, credential);

      // 2. Actualitzar la contrasenya
      await updatePassword(user, newPassword);

      console.log('Contrasenya actualitzada correctament');
    } catch (error: any) {
      console.error('Error canviant contrasenya:', error);
      throw error;
    }
  }

  /**
   * Afegeix una contrasenya a un compte que només entra amb Google; a partir d'aquí s'hi pot entrar de les dues maneres.
   * No es torna a triar el compte: si Firebase troba la sessió massa antiga, es renova amb el que ja s'està fent servir.
   */
  static async createPassword(newPassword: string): Promise<void> {
    const user = auth.currentUser;
    if (!user || !user.email) {
      throw new Error('No hi ha cap usuari autenticat');
    }
    const credential = EmailAuthProvider.credential(user.email, newPassword);
    try {
      await linkWithCredential(user, credential);
    } catch (error: any) {
      if (error?.code !== 'auth/requires-recent-login') throw error;
      await AuthService.renewGoogleSession(user);
      await linkWithCredential(user, credential);
    }
  }

  /** Reautentica amb el compte de Google recordat, sense preguntar res. Només si no pot, obre el selector. */
  private static async renewGoogleSession(user: FirebaseUser): Promise<void> {
    if (GoogleSignin) {
      try {
        AuthService.configureGoogle();
        const { data } = await GoogleSignin.signInSilently();
        if (data?.idToken) {
          await reauthenticateWithCredential(user, GoogleAuthProvider.credential(data.idToken));
          return;
        }
      } catch (error) {
        console.warn("No s'ha pogut renovar la sessió amb el compte de Google recordat:", error);
      }
    }
    await AuthService.reauthenticate(user);
  }

  /**
   * Inicia el procés de canvi de correu electrònic de l'usuari actual
   * Requereix reautenticació amb la contrasenya actual
   * Envia un email de verificació al correu actual amb un enllaç per confirmar el canvi
   * 
   * @param password - Contrasenya actual per reautenticar
   * @param newEmail - Nou correu electrònic
   */
  static async changeEmail(password: string, newEmail: string): Promise<void> {
    try {
      const user = auth.currentUser;
      if (!user || !user.email) {
        throw new Error('No hi ha cap usuari autenticat');
      }

      const oldEmail = user.email;

      // 1. Comprovar si el nou email ja existeix
      try {
        const signInMethods = await fetchSignInMethodsForEmail(auth, newEmail);
        if (signInMethods && signInMethods.length > 0) {
          // L'email ja està en ús
          const error: any = new Error('EMAIL_ALREADY_IN_USE');
          error.code = 'auth/email-already-in-use';
          throw error;
        }
      } catch (error: any) {
        // Si l'error no és de xarxa, propagar-lo
        if (error.code === 'auth/email-already-in-use') {
          throw error;
        }
        // Si és un altre error (per exemple xarxa), continuar igualment
        console.log('No s\'ha pogut verificar si l\'email existeix, continuant...');
      }

      // 2. Reautenticar l'usuari amb la contrasenya actual
      const credential = EmailAuthProvider.credential(oldEmail, password);
      await reauthenticateWithCredential(user, credential);
      console.log('Usuari reautenticat correctament');

      // 3. Enviar email de verificació ABANS de canviar l'email
      // L'email només es canviarà quan l'usuari faci clic a l'enllaç de verificació
      await verifyBeforeUpdateEmail(user, newEmail);
      console.log('Email de verificació enviat. L\'email es canviarà quan l\'usuari verifiqui el nou correu');
    } catch (error: any) {
      console.error('Error iniciant canvi de correu electrònic:', error);
      throw error;
    }
  }
}
