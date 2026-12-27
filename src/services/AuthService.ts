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
  reauthenticateWithCredential,
  linkWithCredential,
  EmailAuthProvider,
  verifyBeforeUpdateEmail,
  fetchSignInMethodsForEmail
} from './firebase';
import type { FirebaseUser } from './firebase';

export type { FirebaseUser };
import { UsersService, UserCreateData } from './UsersService';
let GoogleSignin: any = null;
try {
  const googleSigninModule = require('@react-native-google-signin/google-signin');
  GoogleSignin = googleSigninModule.GoogleSignin;
} catch (error) {
  console.warn('Google Sign In no disponible - executant en Expo Go o sense configuració nativa');
}
import { FIREBASE_WEB_CLIENT_ID } from '@env';

export interface SignUpData {
  email: string;
  password: string;
  username: string;
  language: string;
  birthDate?: string;
}

export interface LoginData {
  email: string;
  password: string;
}

export class AuthService {
  static async signUp(signUpData: SignUpData): Promise<FirebaseUser> {
    try {
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        signUpData.email,
        signUpData.password
      );

      const firebaseUser = userCredential.user;

      await updateProfile(firebaseUser, {
        displayName: signUpData.username
      });

      await firebaseUser.getIdToken();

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
        backendUser = await UsersService.createUser(userData);
        if (!backendUser && ['eu', 'gl', 'oc', 'pt'].includes(userData.language ?? '')) backendUser = await UsersService.createUser({ ...userData, language: 'ca' });
      } catch (error: any) {
        await firebaseUser.delete().catch((e: any) => console.error('Error esborrant l\'usuari de Firebase:', e));
        if (error?.code === 'underage') {
          const underage: any = new Error('UNDERAGE');
          underage.code = 'underage';
          throw underage;
        }
        throw error;
      }

      if (!backendUser) {
        await firebaseUser.delete();
        throw new Error('Error creant l\'usuari al backend');
      }

      await sendEmailVerification(firebaseUser);

      await signOut(auth);
      console.log('Sessió tancada després del registre. L\'usuari haurà de fer login després de verificar el correu.');

      return firebaseUser;
    } catch (error: any) {
      console.error('Error durant el registre:', error);
      throw error;
    }
  }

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

  static async loginWithGoogle(): Promise<FirebaseUser> {
    if (!GoogleSignin) {
      throw new Error('GOOGLE_SIGNIN_NOT_AVAILABLE');
    }
    
    try {
      const idToken = await AuthService.getGoogleIdToken();

      const googleCredential = GoogleAuthProvider.credential(idToken);

      const userCredential = await signInWithCredential(auth, googleCredential);
      const firebaseUser = userCredential.user;

      await firebaseUser.getIdToken();

      let backendUser = await UsersService.getUserByUid(firebaseUser.uid);

      if (!backendUser) {
        console.log('Usuari nou de Google, creant al backend...');
        
        const userData: UserCreateData = {
          username: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Usuari',
          email: firebaseUser.email || '',
          language: 'ca',
        };

        backendUser = await UsersService.createUser(userData);

        if (!backendUser) {
          console.error('Error creant l\'usuari al backend');
        }
      }

      return firebaseUser;
    } catch (error: any) {
      if (error.message !== 'LOGIN_CANCELLED') console.error('Error durant el login amb Google:', error);
      throw error;
    }
  }

  private static configureGoogle(): void {
    GoogleSignin.configure({
      webClientId: FIREBASE_WEB_CLIENT_ID,
      offlineAccess: false,
    });
  }

  private static async chooseGoogleAccount() {
    const response = await GoogleSignin.signIn();
    // Des de la versió 13 de la llibreria, tirar enrere és una resposta i no un error
    if (response.type === 'cancelled') throw new Error('LOGIN_CANCELLED');
    return response;
  }

  private static async getGoogleIdToken(): Promise<string> {
    AuthService.configureGoogle();

    await GoogleSignin.hasPlayServices();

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

  static currentUserUsesPassword(): boolean {
    return !!auth.currentUser?.providerData.some((p) => p.providerId === 'password');
  }

  static async logout(): Promise<void> {
    try {
      if (GoogleSignin) {
        // signOut necessita el client configurat (amb la sessió restaurada a l'arrencada no ho està)
        AuthService.configureGoogle();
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

  static async resetPassword(email: string): Promise<void> {
    try {
      await sendPasswordResetEmail(auth, email);
    } catch (error: any) {
      console.error('Error enviant email de recuperació:', error);
      throw error;
    }
  }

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

  static getCurrentUser(): FirebaseUser | null {
    return auth.currentUser;
  }

  static onAuthStateChange(callback: (user: FirebaseUser | null) => void): () => void {
    return onAuthStateChanged(auth, callback);
  }

  static deleteRetryDelayMs = 1500;

  static async deleteAccount(password?: string): Promise<void> {
    try {
      const user = auth.currentUser;
      if (!user) {
        throw new Error('No hi ha cap usuari autenticat');
      }

      await AuthService.reauthenticate(user, password);

      await user.getIdToken();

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

      try {
        await AuthService.logout();
      } catch (e) {
        console.warn("No s'ha pogut tancar la sessió local després d'esborrar el compte:", e);
      }

      console.log('Compte eliminat correctament (backend i Firebase)');
    } catch (error: any) {
      console.error('Error eliminant compte:', error);
      throw error;
    }
  }

  static isGoogleSignInAvailable(): boolean {
    return GoogleSignin !== null;
  }

  static async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    try {
      const user = auth.currentUser;
      if (!user || !user.email) {
        throw new Error('No hi ha cap usuari autenticat');
      }

      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, credential);

      await updatePassword(user, newPassword);

      console.log('Contrasenya actualitzada correctament');
    } catch (error: any) {
      console.error('Error canviant contrasenya:', error);
      throw error;
    }
  }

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

  static async changeEmail(password: string, newEmail: string): Promise<void> {
    try {
      const user = auth.currentUser;
      if (!user || !user.email) {
        throw new Error('No hi ha cap usuari autenticat');
      }

      const oldEmail = user.email;

      try {
        const signInMethods = await fetchSignInMethodsForEmail(auth, newEmail);
        if (signInMethods && signInMethods.length > 0) {
          const error: any = new Error('EMAIL_ALREADY_IN_USE');
          error.code = 'auth/email-already-in-use';
          throw error;
        }
      } catch (error: any) {
        if (error.code === 'auth/email-already-in-use') {
          throw error;
        }
        console.log('No s\'ha pogut verificar si l\'email existeix, continuant...');
      }

      const credential = EmailAuthProvider.credential(oldEmail, password);
      await reauthenticateWithCredential(user, credential);
      console.log('Usuari reautenticat correctament');

      await verifyBeforeUpdateEmail(user, newEmail);
    } catch (error: any) {
      console.error('Error iniciant canvi de correu electrònic:', error);
      throw error;
    }
  }
}
