import type { SignUpData, LoginData } from '../../../services/AuthService';
import { getAuthToken } from '../../../services/authToken';
import { UsersService } from '../../../services/UsersService';
import { authErrorKey } from '../../../utils/authErrors';
import { NO_NETWORK_CODE } from '../../../services/apiErrors';
import * as firebase from '../../../services/firebase';

const mockGoogleSignin = {
  configure: jest.fn(),
  hasPlayServices: jest.fn(),
  signIn: jest.fn(),
  signInSilently: jest.fn(),
  signOut: jest.fn().mockResolvedValue(undefined),
};

const mockGoogleCredential = jest.fn().mockReturnValue('google-credential');

jest.mock('../../../services/firebase');
jest.mock('../../../services/UsersService');
jest.mock('@env', () => ({
  FIREBASE_WEB_CLIENT_ID: 'test-web-client-id',
}));

jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: mockGoogleSignin,
}));

let AuthService: typeof import('../../../services/AuthService').AuthService;

describe('AuthService - Tests Unitaris', () => {
  beforeAll(() => {
    AuthService = require('../../../services/AuthService').AuthService;
  });
  const mockAuth = {
    currentUser: null,
  } as any;

  const mockUser = {
    uid: 'test-uid-123',
    email: 'test@example.com',
    displayName: 'Test User',
    emailVerified: false,
    photoURL: null,
    providerData: [{ providerId: 'password' }],
    getIdToken: jest.fn().mockResolvedValue('mock-token-123'),
    reload: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockResolvedValue(undefined),
  } as any;

  const mockUserCredential = {
    user: mockUser,
  } as any;

  beforeEach(() => {
    jest.clearAllMocks();
    (firebase.auth as any) = mockAuth;
    (firebase.GoogleAuthProvider as any).credential = mockGoogleCredential;
  });

  describe('signUp', () => {
    const signUpData: SignUpData = {
      email: 'newuser@example.com',
      password: 'Test123456!',
      username: 'newuser',
      language: 'ca',
    };

    it('hauria de registrar un usuari amb èxit', async () => {
      (firebase.createUserWithEmailAndPassword as jest.Mock).mockResolvedValue(mockUserCredential);
      (firebase.updateProfile as jest.Mock).mockResolvedValue(undefined);
      (firebase.sendEmailVerification as jest.Mock).mockResolvedValue(undefined);
      (mockUser.getIdToken as jest.Mock).mockResolvedValue('mock-token');
      (UsersService.createUser as jest.Mock).mockResolvedValue({
        id: 1,
        uid: mockUser.uid,
        username: signUpData.username,
        email: signUpData.email,
      });
      (firebase.signOut as jest.Mock).mockResolvedValue(undefined);

      const result = await AuthService.signUp(signUpData);

      expect(firebase.createUserWithEmailAndPassword).toHaveBeenCalledWith(
        mockAuth,
        signUpData.email,
        signUpData.password
      );
      expect(firebase.updateProfile).toHaveBeenCalledWith(mockUser, {
        displayName: signUpData.username,
      });
      expect(firebase.sendEmailVerification).toHaveBeenCalledWith(mockUser);
      expect(UsersService.createUser).toHaveBeenCalledWith(
        {
          username: signUpData.username,
          email: signUpData.email,
          language: signUpData.language,
        }
      );
      expect(firebase.signOut).toHaveBeenCalledWith(mockAuth);
      expect(result).toBe(mockUser);
    });

    it('hauria d\'eliminar l\'usuari de Firebase si falla la creació al backend', async () => {
      (firebase.createUserWithEmailAndPassword as jest.Mock).mockResolvedValue(mockUserCredential);
      (firebase.updateProfile as jest.Mock).mockResolvedValue(undefined);
      (firebase.sendEmailVerification as jest.Mock).mockResolvedValue(undefined);
      (mockUser.getIdToken as jest.Mock).mockResolvedValue('mock-token');
      (UsersService.createUser as jest.Mock).mockResolvedValue(null);

      await expect(AuthService.signUp(signUpData)).rejects.toThrow(
        'Error creant l\'usuari al backend'
      );
      expect(mockUser.delete).toHaveBeenCalled();
    });

    it.each(['eu', 'gl', 'oc', 'pt'] as const)('si el servidor no coneix %s, crea el compte en català', async (language) => {
      (firebase.createUserWithEmailAndPassword as jest.Mock).mockResolvedValue(mockUserCredential);
      (UsersService.createUser as jest.Mock).mockResolvedValueOnce(null).mockResolvedValueOnce({ uid: mockUser.uid });

      await AuthService.signUp({ ...signUpData, language });

      expect((UsersService.createUser as jest.Mock).mock.calls.map(([data]) => data.language)).toEqual([language, 'ca']);
      expect(mockUser.delete).not.toHaveBeenCalled();
    });

    it('hauria d\'enviar birth_date i esborrar l\'usuari de Firebase si el backend respon underage', async () => {
      (firebase.createUserWithEmailAndPassword as jest.Mock).mockResolvedValue(mockUserCredential);
      (firebase.updateProfile as jest.Mock).mockResolvedValue(undefined);
      (firebase.sendEmailVerification as jest.Mock).mockResolvedValue(undefined);
      (mockUser.getIdToken as jest.Mock).mockResolvedValue('mock-token');
      (mockUser.delete as jest.Mock).mockResolvedValue(undefined);
      (UsersService.createUser as jest.Mock).mockRejectedValue({ code: 'underage', status: 403 });

      await expect(AuthService.signUp({ ...signUpData, birthDate: '2015-01-01' })).rejects.toMatchObject({
        code: 'underage',
      });
      expect(UsersService.createUser).toHaveBeenCalledWith(
        expect.objectContaining({ birth_date: '2015-01-01' })
      );
      expect(mockUser.delete).toHaveBeenCalled();
      expect(firebase.sendEmailVerification).not.toHaveBeenCalled();
    });

    it('hauria de propagar errors de Firebase', async () => {
      const firebaseError = new Error('auth/email-already-in-use');
      (firebase.createUserWithEmailAndPassword as jest.Mock).mockRejectedValue(firebaseError);

      await expect(AuthService.signUp(signUpData)).rejects.toThrow(firebaseError);
    });

    it('hauria de gestionar errors en l\'enviament d\'email de verificació', async () => {
      (firebase.createUserWithEmailAndPassword as jest.Mock).mockResolvedValue(mockUserCredential);
      (firebase.updateProfile as jest.Mock).mockResolvedValue(undefined);
      (firebase.sendEmailVerification as jest.Mock).mockRejectedValue(
        new Error('Failed to send verification email')
      );

      await expect(AuthService.signUp(signUpData)).rejects.toThrow();
    });
  });

  describe('login', () => {
    const loginData: LoginData = {
      email: 'test@example.com',
      password: 'Test123456!',
    };

    it('hauria de fer login amb credencials correctes', async () => {
      (firebase.signInWithEmailAndPassword as jest.Mock).mockResolvedValue(mockUserCredential);

      const result = await AuthService.login(loginData);

      expect(firebase.signInWithEmailAndPassword).toHaveBeenCalledWith(
        mockAuth,
        loginData.email,
        loginData.password
      );
      expect(result).toBe(mockUser);
    });

    it('hauria de retornar l\'usuari amb totes les propietats', async () => {
      const verifiedUser = { ...mockUser, emailVerified: true };
      (firebase.signInWithEmailAndPassword as jest.Mock).mockResolvedValue({
        user: verifiedUser,
      });

      const result = await AuthService.login(loginData);

      expect(result.emailVerified).toBe(true);
    });

    it('hauria de fallar amb credencials incorrectes', async () => {
      const authError = new Error('auth/wrong-password');
      (firebase.signInWithEmailAndPassword as jest.Mock).mockRejectedValue(authError);

      await expect(AuthService.login(loginData)).rejects.toThrow(authError);
    });

    it('hauria de fallar amb usuari no existent', async () => {
      const authError = new Error('auth/user-not-found');
      (firebase.signInWithEmailAndPassword as jest.Mock).mockRejectedValue(authError);

      await expect(AuthService.login(loginData)).rejects.toThrow(authError);
    });
  });

  describe('loginWithGoogle', () => {
    const mockGoogleUser = {
      uid: 'google-uid-123',
      email: 'google@example.com',
      displayName: 'Google User',
      emailVerified: true,
      photoURL: 'https://example.com/photo.jpg',
      getIdToken: jest.fn().mockResolvedValue('google-token'),
    };

    beforeEach(() => {
      mockGoogleSignin.configure.mockClear();
      mockGoogleSignin.hasPlayServices.mockClear();
      mockGoogleSignin.signIn.mockClear();
      mockGoogleCredential.mockClear();
      mockGoogleCredential.mockReturnValue('google-credential');
    });

    it('hauria de fer login amb Google per usuari existent', async () => {
      mockGoogleSignin.hasPlayServices.mockResolvedValue(true);
      mockGoogleSignin.signIn.mockResolvedValue({
        data: { idToken: 'google-id-token' },
      });
      (firebase.signInWithCredential as jest.Mock).mockResolvedValue({
        user: mockGoogleUser,
      });
      (UsersService.getUserByUid as jest.Mock).mockResolvedValue({
        id: 1,
        uid: mockGoogleUser.uid,
        username: mockGoogleUser.displayName,
        email: mockGoogleUser.email,
      });

      const result = await AuthService.loginWithGoogle();

      expect(mockGoogleSignin.configure).toHaveBeenCalled();
      expect(mockGoogleSignin.hasPlayServices).toHaveBeenCalled();
      expect(mockGoogleSignin.signIn).toHaveBeenCalled();
      expect(mockGoogleSignin.signOut.mock.invocationCallOrder.at(-1)).toBeLessThan(mockGoogleSignin.signIn.mock.invocationCallOrder.at(-1)!);
      expect(firebase.signInWithCredential).toHaveBeenCalledWith(mockAuth, 'google-credential');
      expect(result).toBe(mockGoogleUser);
    });

    it('hauria de crear usuari al backend per usuari nou de Google', async () => {
      mockGoogleSignin.hasPlayServices.mockResolvedValue(true);
      mockGoogleSignin.signIn.mockResolvedValue({
        data: { idToken: 'google-id-token' },
      });
      (firebase.signInWithCredential as jest.Mock).mockResolvedValue({
        user: mockGoogleUser,
      });
      (UsersService.getUserByUid as jest.Mock).mockResolvedValue(null);
      (UsersService.createUser as jest.Mock).mockResolvedValue({
        id: 1,
        uid: mockGoogleUser.uid,
        username: mockGoogleUser.displayName,
        email: mockGoogleUser.email,
      });

      const result = await AuthService.loginWithGoogle();

      expect(UsersService.createUser).toHaveBeenCalledWith(
        {
          username: mockGoogleUser.displayName,
          email: mockGoogleUser.email,
          language: 'ca',
        }
      );
      expect(result).toBe(mockGoogleUser);
    });

    it('hauria de gestionar error si no hi ha ID token', async () => {
      mockGoogleSignin.hasPlayServices.mockResolvedValue(true);
      mockGoogleSignin.signIn.mockResolvedValue({
        data: { idToken: null },
      });

      await expect(AuthService.loginWithGoogle()).rejects.toThrow(
        'No s\'ha pogut obtenir l\'ID token de Google'
      );
    }, 10000);

    it('hauria de gestionar cancel·lació del login', async () => {
      mockGoogleSignin.hasPlayServices.mockResolvedValue(true);
      const log = jest.spyOn(console, 'error');
      mockGoogleSignin.signIn.mockResolvedValue({ type: 'cancelled', data: null });

      await expect(AuthService.loginWithGoogle()).rejects.toThrow('LOGIN_CANCELLED');
      expect(log).not.toHaveBeenCalled();
    }, 10000);

    it('hauria de continuar encara que falli la creació al backend', async () => {
      mockGoogleSignin.hasPlayServices.mockResolvedValue(true);
      mockGoogleSignin.signIn.mockResolvedValue({
        data: { idToken: 'google-id-token' },
      });
      (firebase.signInWithCredential as jest.Mock).mockResolvedValue({
        user: mockGoogleUser,
      });
      (UsersService.getUserByUid as jest.Mock).mockResolvedValue(null);
      (UsersService.createUser as jest.Mock).mockResolvedValue(null);

      const result = await AuthService.loginWithGoogle();

      expect(result).toBe(mockGoogleUser);
    });

    it('hauria de gestionar nom d\'usuari alternatiu quan displayName és null', async () => {
      const userWithoutName = { ...mockGoogleUser, displayName: null };
      mockGoogleSignin.hasPlayServices.mockResolvedValue(true);
      mockGoogleSignin.signIn.mockResolvedValue({
        data: { idToken: 'google-id-token' },
      });
      (firebase.signInWithCredential as jest.Mock).mockResolvedValue({
        user: userWithoutName,
      });
      (UsersService.getUserByUid as jest.Mock).mockResolvedValue(null);
      (UsersService.createUser as jest.Mock).mockResolvedValue({
        id: 1,
        uid: userWithoutName.uid,
      });

      await AuthService.loginWithGoogle();

      expect(UsersService.createUser).toHaveBeenCalledWith(
        expect.objectContaining({
          username: 'google',
        })
      );
    });
  });

  describe('logout', () => {
    it('hauria de tancar sessió correctament', async () => {
      (firebase.signOut as jest.Mock).mockResolvedValue(undefined);

      await AuthService.logout();

      expect(firebase.signOut).toHaveBeenCalledWith(mockAuth);
      expect(mockGoogleSignin.signOut).toHaveBeenCalled();
    });

    it("configura Google abans de signOut (sessió restaurada a l'arrencada)", async () => {
      (firebase.signOut as jest.Mock).mockResolvedValue(undefined);
      mockGoogleSignin.configure.mockClear();

      await AuthService.logout();

      expect(mockGoogleSignin.configure).toHaveBeenCalled();
      expect(mockGoogleSignin.configure.mock.invocationCallOrder[0]).toBeLessThan(
        mockGoogleSignin.signOut.mock.invocationCallOrder[0]
      );
    });

    it('no ha de fallar si GoogleSignin.signOut falla', async () => {
      mockGoogleSignin.signOut.mockRejectedValueOnce(new Error('x'));
      (firebase.signOut as jest.Mock).mockResolvedValue(undefined);

      await expect(AuthService.logout()).resolves.toBeUndefined();
      expect(firebase.signOut).toHaveBeenCalledWith(mockAuth);
    });

    it('hauria de propagar errors de Firebase', async () => {
      const error = new Error('Sign out failed');
      (firebase.signOut as jest.Mock).mockRejectedValue(error);

      await expect(AuthService.logout()).rejects.toThrow(error);
    });
  });

  describe('resetPassword', () => {
    const email = 'reset@example.com';

    it('hauria d\'enviar email de recuperació', async () => {
      (firebase.sendPasswordResetEmail as jest.Mock).mockResolvedValue(undefined);

      await AuthService.resetPassword(email);

      expect(firebase.sendPasswordResetEmail).toHaveBeenCalledWith(mockAuth, email);
    });

    it('hauria de propagar errors de Firebase', async () => {
      const error = new Error('auth/user-not-found');
      (firebase.sendPasswordResetEmail as jest.Mock).mockRejectedValue(error);

      await expect(AuthService.resetPassword(email)).rejects.toThrow(error);
    });
  });

  describe('resendVerificationEmail', () => {
    it('hauria d\'enviar email de verificació amb usuari proporcionat', async () => {
      (firebase.sendEmailVerification as jest.Mock).mockResolvedValue(undefined);

      await AuthService.resendVerificationEmail(mockUser);

      expect(firebase.sendEmailVerification).toHaveBeenCalledWith(mockUser);
    });

    it('hauria d\'utilitzar currentUser si no es proporciona usuari', async () => {
      mockAuth.currentUser = mockUser;
      (firebase.sendEmailVerification as jest.Mock).mockResolvedValue(undefined);

      await AuthService.resendVerificationEmail();

      expect(firebase.sendEmailVerification).toHaveBeenCalledWith(mockUser);
    });

    it('hauria de fallar si no hi ha usuari autenticat', async () => {
      mockAuth.currentUser = null;

      await expect(AuthService.resendVerificationEmail()).rejects.toThrow(
        'No hi ha cap usuari autenticat'
      );
    });

    it('hauria de fallar si l\'email ja està verificat', async () => {
      const verifiedUser = { ...mockUser, emailVerified: true };

      await expect(AuthService.resendVerificationEmail(verifiedUser)).rejects.toThrow(
        'L\'email ja està verificat'
      );
    });
  });

  describe('getAuthToken (sessió persistida invàlida)', () => {
    it('tanca la sessió si el refresh token ja no és vàlid', async () => {
      mockAuth.currentUser = mockUser;
      (mockUser.getIdToken as jest.Mock).mockRejectedValueOnce(
        Object.assign(new Error('expired'), { code: 'auth/user-token-expired' })
      );
      (firebase.signOut as jest.Mock).mockResolvedValue(undefined);

      const token = await getAuthToken();

      expect(token).toBeNull();
      expect(firebase.signOut).toHaveBeenCalledWith(mockAuth);
    });

    it('si no la pot tancar, tampoc dona cap token ni peta', async () => {
      mockAuth.currentUser = mockUser;
      (mockUser.getIdToken as jest.Mock).mockRejectedValueOnce(Object.assign(new Error('expired'), { code: 'auth/user-token-expired' }));
      (firebase.signOut as jest.Mock).mockRejectedValueOnce(new Error('x'));

      expect(await getAuthToken()).toBeNull();
    });

    it('no tanca la sessió per un error de xarxa', async () => {
      mockAuth.currentUser = mockUser;
      (mockUser.getIdToken as jest.Mock).mockRejectedValueOnce(
        Object.assign(new Error('net'), { code: 'auth/network-request-failed' })
      );

      const token = await getAuthToken();

      expect(token).toBeNull();
      expect(firebase.signOut).not.toHaveBeenCalled();
    });
  });

  describe('getAuthToken', () => {
    it('hauria de retornar el token d\'un usuari autenticat', async () => {
      mockAuth.currentUser = mockUser;
      (mockUser.getIdToken as jest.Mock).mockResolvedValue('test-token');

      const token = await getAuthToken();

      expect(token).toBe('test-token');
      expect(mockUser.getIdToken).toHaveBeenCalledWith(false);
    });

    it('hauria de forçar refresh si es sol·licita', async () => {
      mockAuth.currentUser = mockUser;
      (mockUser.getIdToken as jest.Mock).mockResolvedValue('refreshed-token');

      const token = await getAuthToken(true);

      expect(token).toBe('refreshed-token');
      expect(mockUser.getIdToken).toHaveBeenCalledWith(true);
    });

    it('hauria de retornar null si no hi ha usuari', async () => {
      mockAuth.currentUser = null;

      const token = await getAuthToken();

      expect(token).toBeNull();
    });

    it('hauria de retornar null en cas d\'error', async () => {
      mockAuth.currentUser = mockUser;
      (mockUser.getIdToken as jest.Mock).mockRejectedValue(new Error('Token error'));

      const token = await getAuthToken();

      expect(token).toBeNull();
    });
  });

  describe('getCurrentUser', () => {
    it('hauria de retornar l\'usuari actual', () => {
      mockAuth.currentUser = mockUser;

      const user = AuthService.getCurrentUser();

      expect(user).toBe(mockUser);
    });

    it('hauria de retornar null si no hi ha usuari', () => {
      mockAuth.currentUser = null;

      const user = AuthService.getCurrentUser();

      expect(user).toBeNull();
    });
  });

  describe('onAuthStateChange', () => {
    it('hauria de subscriure a canvis d\'estat', () => {
      const callback = jest.fn();
      const unsubscribe = jest.fn();
      (firebase.onAuthStateChanged as jest.Mock).mockReturnValue(unsubscribe);

      const result = AuthService.onAuthStateChange(callback);

      expect(firebase.onAuthStateChanged).toHaveBeenCalledWith(mockAuth, callback);
      expect(result).toBe(unsubscribe);
    });
  });

  describe('deleteAccount', () => {
    beforeEach(() => {
      (mockUser.delete as jest.Mock).mockClear();
      (firebase.signOut as jest.Mock).mockClear();
      (UsersService.deleteUserWithStatus as jest.Mock).mockReset();
      AuthService.deleteRetryDelayMs = 0;
    });

    it('si el backend va bé, tanca la sessió local i NO crida user.delete()', async () => {
      mockAuth.currentUser = mockUser;
      (mockUser.getIdToken as jest.Mock).mockResolvedValue('delete-token');
      (UsersService.deleteUserWithStatus as jest.Mock).mockResolvedValue({ ok: true, status: 204 });

      await AuthService.deleteAccount('Pass123!');

      expect(UsersService.deleteUserWithStatus).toHaveBeenCalledWith(mockUser.uid);
      expect(firebase.signOut).toHaveBeenCalledWith(mockAuth);
      expect(mockUser.delete).not.toHaveBeenCalled();
    });

    it('500 del backend: reintenta un cop i si va bé (204) tanca la sessió local', async () => {
      mockAuth.currentUser = mockUser;
      (mockUser.getIdToken as jest.Mock).mockResolvedValue('delete-token');
      (UsersService.deleteUserWithStatus as jest.Mock)
        .mockResolvedValueOnce({ ok: false, status: 500 })
        .mockResolvedValueOnce({ ok: true, status: 204 });

      await AuthService.deleteAccount('Pass123!');

      expect(UsersService.deleteUserWithStatus).toHaveBeenCalledTimes(2);
      expect(firebase.signOut).toHaveBeenCalledWith(mockAuth);
      expect(mockUser.delete).not.toHaveBeenCalled();
    });

    it('500 persistent: llança delete_failed (reintentable), sense signOut ni user.delete()', async () => {
      mockAuth.currentUser = mockUser;
      (mockUser.getIdToken as jest.Mock).mockResolvedValue('delete-token');
      (UsersService.deleteUserWithStatus as jest.Mock).mockResolvedValue({ ok: false, status: 500 });

      await expect(AuthService.deleteAccount('Pass123!')).rejects.toMatchObject({ code: 'delete_failed' });

      expect(UsersService.deleteUserWithStatus).toHaveBeenCalledTimes(2);
      expect(mockUser.delete).not.toHaveBeenCalled();
      expect(firebase.signOut).not.toHaveBeenCalled();
    });

    it('error de xarxa (status null): reintenta un cop i llança delete_failed', async () => {
      mockAuth.currentUser = mockUser;
      (mockUser.getIdToken as jest.Mock).mockResolvedValue('delete-token');
      (UsersService.deleteUserWithStatus as jest.Mock).mockResolvedValue({ ok: false, status: null });

      await expect(AuthService.deleteAccount('Pass123!')).rejects.toMatchObject({ code: 'delete_failed' });
      expect(UsersService.deleteUserWithStatus).toHaveBeenCalledTimes(2);
      expect(firebase.signOut).not.toHaveBeenCalled();
    });

    it.each([401, 403])('%i: llança delete_unauthorized sense reintentar ni fer signOut', async (status) => {
      mockAuth.currentUser = mockUser;
      (mockUser.getIdToken as jest.Mock).mockResolvedValue('delete-token');
      (UsersService.deleteUserWithStatus as jest.Mock).mockResolvedValue({ ok: false, status });

      await expect(AuthService.deleteAccount('Pass123!')).rejects.toMatchObject({ code: 'delete_unauthorized' });
      expect(UsersService.deleteUserWithStatus).toHaveBeenCalledTimes(1);
      expect(firebase.signOut).not.toHaveBeenCalled();
    });

    it('delete_unauthorized es tradueix a auth.errors.deleteUnauthorized', () => {
      expect(authErrorKey('delete_unauthorized')).toBe('auth.errors.deleteUnauthorized');
    });

    it('delete_failed es tradueix a auth.errors.deleteFailed', () => {
      expect(authErrorKey('delete_failed')).toBe('auth.errors.deleteFailed');
    });

    it("si el tancament de sessió local falla després d'esborrar, no llança", async () => {
      mockAuth.currentUser = mockUser;
      (mockUser.getIdToken as jest.Mock).mockResolvedValue('delete-token');
      (UsersService.deleteUserWithStatus as jest.Mock).mockResolvedValue({ ok: true, status: 204 });
      (firebase.signOut as jest.Mock).mockRejectedValueOnce(new Error('signout failed'));

      await expect(AuthService.deleteAccount('Pass123!')).resolves.toBeUndefined();
    });

    it('hauria de fallar si no hi ha usuari', async () => {
      mockAuth.currentUser = null;

      await expect(AuthService.deleteAccount()).rejects.toThrow(
        'No hi ha cap usuari autenticat'
      );
    });

    it("hauria de reautenticar amb la contrasenya abans d'esborrar res", async () => {
      mockAuth.currentUser = mockUser;
      (firebase.EmailAuthProvider.credential as jest.Mock).mockReturnValue('pwd-cred');
      (firebase.reauthenticateWithCredential as jest.Mock).mockResolvedValue(undefined);
      (mockUser.getIdToken as jest.Mock).mockResolvedValue('t');
      (UsersService.deleteUserWithStatus as jest.Mock).mockResolvedValue({ ok: true, status: 204 });

      await AuthService.deleteAccount('Pass123!');

      expect(firebase.reauthenticateWithCredential).toHaveBeenCalledWith(mockUser, 'pwd-cred');
    });

    it("no ha d'esborrar res si falta la contrasenya (compte email/contrasenya)", async () => {
      mockAuth.currentUser = mockUser;
      (UsersService.deleteUserWithStatus as jest.Mock).mockClear();

      await expect(AuthService.deleteAccount()).rejects.toThrow('PASSWORD_REQUIRED');
      expect(UsersService.deleteUserWithStatus).not.toHaveBeenCalled();
    });

    it("no ha d'esborrar res si la reautenticació falla", async () => {
      mockAuth.currentUser = mockUser;
      (UsersService.deleteUserWithStatus as jest.Mock).mockClear();
      (firebase.reauthenticateWithCredential as jest.Mock).mockRejectedValueOnce(
        Object.assign(new Error('bad'), { code: 'auth/invalid-credential' })
      );

      await expect(AuthService.deleteAccount('wrong')).rejects.toThrow('bad');
      expect(UsersService.deleteUserWithStatus).not.toHaveBeenCalled();
      expect(firebase.signOut).not.toHaveBeenCalled();
    });

    it('compte de Google: reautentica amb el selector de Google', async () => {
      const googleUser = { ...mockUser, providerData: [{ providerId: 'google.com' }] };
      mockAuth.currentUser = googleUser;
      mockGoogleSignin.hasPlayServices.mockResolvedValue({ ok: true, status: 204 });
      mockGoogleSignin.signIn.mockResolvedValue({ data: { idToken: 'g-id-token' } });
      (firebase.reauthenticateWithCredential as jest.Mock).mockResolvedValue(undefined);
      (googleUser.getIdToken as jest.Mock).mockResolvedValue('t');
      (UsersService.deleteUserWithStatus as jest.Mock).mockResolvedValue({ ok: true, status: 204 });

      await AuthService.deleteAccount();

      expect(mockGoogleSignin.signIn).toHaveBeenCalled();
      expect(firebase.reauthenticateWithCredential).toHaveBeenCalled();
      expect(googleUser.delete).not.toHaveBeenCalled();
      expect(firebase.signOut).toHaveBeenCalledWith(mockAuth);
    });
  });

  describe('createPassword', () => {
    const googleUser: any = { uid: 'g', email: 'g@example.com', providerData: [{ providerId: 'google.com', email: 'g@example.com' }] };
    const tooOld = Object.assign(new Error('vella'), { code: 'auth/requires-recent-login' });
    const link = firebase.linkWithCredential as jest.Mock;
    const reauthenticate = firebase.reauthenticateWithCredential as jest.Mock;
    beforeEach(() => {
      [link, reauthenticate, mockGoogleSignin.signIn, mockGoogleSignin.signInSilently].forEach((mock) => mock.mockReset());
      mockAuth.currentUser = googleUser;
      mockGoogleSignin.hasPlayServices.mockResolvedValue(true);
    });

    it('amb la sessió recent, afegeix la contrasenya sense demanar cap compte', async () => {
      await AuthService.createPassword('NovaClau25!');
      expect(link).toHaveBeenCalledTimes(1);
      expect(mockGoogleSignin.signIn).not.toHaveBeenCalled();
      expect(mockGoogleSignin.signInSilently).not.toHaveBeenCalled();
    });

    it('amb la sessió antiga, la renova amb el compte recordat i hi torna, sense selector', async () => {
      link.mockRejectedValueOnce(tooOld);
      mockGoogleSignin.signInSilently.mockResolvedValue({ type: 'success', data: { idToken: 'recordat' } });
      await AuthService.createPassword('NovaClau25!');
      expect(reauthenticate).toHaveBeenCalledTimes(1);
      expect(link).toHaveBeenCalledTimes(2);
      expect(mockGoogleSignin.signIn).not.toHaveBeenCalled();
    });

    it('si el mòbil no recorda cap compte, el demana; i si se\'n tria un altre, no canvia res', async () => {
      link.mockRejectedValueOnce(tooOld);
      mockGoogleSignin.signInSilently.mockResolvedValue({ type: 'noSavedCredentialFound', data: null });
      mockGoogleSignin.signIn.mockResolvedValue({ type: 'success', data: { idToken: 'altre' } });
      reauthenticate.mockRejectedValueOnce(Object.assign(new Error('altre compte'), { code: 'auth/user-mismatch' }));
      await expect(AuthService.createPassword('NovaClau25!')).rejects.toMatchObject({ code: 'auth/user-mismatch' });
      expect(link).toHaveBeenCalledTimes(1);
    });
  });

  describe('changePassword', () => {
    const currentPassword = 'OldPass123!';
    const newPassword = 'NewPass123!';

    it('hauria de canviar la contrasenya correctament', async () => {
      mockAuth.currentUser = mockUser;
      const mockCredential = { providerId: 'password' };
      (firebase.EmailAuthProvider.credential as jest.Mock).mockReturnValue(mockCredential);
      (firebase.reauthenticateWithCredential as jest.Mock).mockResolvedValue(undefined);
      (firebase.updatePassword as jest.Mock).mockResolvedValue(undefined);

      await AuthService.changePassword(currentPassword, newPassword);

      expect(firebase.EmailAuthProvider.credential).toHaveBeenCalledWith(
        mockUser.email,
        currentPassword
      );
      expect(firebase.reauthenticateWithCredential).toHaveBeenCalledWith(
        mockUser,
        mockCredential
      );
      expect(firebase.updatePassword).toHaveBeenCalledWith(mockUser, newPassword);
    });

    it('hauria de fallar si no hi ha usuari', async () => {
      mockAuth.currentUser = null;

      await expect(AuthService.changePassword(currentPassword, newPassword)).rejects.toThrow(
        'No hi ha cap usuari autenticat'
      );
    });

    it('hauria de fallar si l\'usuari no té email', async () => {
      mockAuth.currentUser = { ...mockUser, email: null };

      await expect(AuthService.changePassword(currentPassword, newPassword)).rejects.toThrow(
        'No hi ha cap usuari autenticat'
      );
    });

    it('hauria de propagar errors de reautenticació', async () => {
      mockAuth.currentUser = mockUser;
      const error = new Error('auth/wrong-password');
      (firebase.EmailAuthProvider.credential as jest.Mock).mockReturnValue({});
      (firebase.reauthenticateWithCredential as jest.Mock).mockRejectedValue(error);

      await expect(AuthService.changePassword(currentPassword, newPassword)).rejects.toThrow(
        error
      );
    });
  });

  describe('changeEmail', () => {
    const password = 'Test123!';
    const newEmail = 'newemail@example.com';

    it('hauria de canviar l\'email correctament', async () => {
      mockAuth.currentUser = mockUser;
      const mockCredential = { providerId: 'password' };
      (firebase.EmailAuthProvider.credential as jest.Mock).mockReturnValue(mockCredential);
      (firebase.reauthenticateWithCredential as jest.Mock).mockResolvedValue(undefined);
      (firebase.verifyBeforeUpdateEmail as jest.Mock).mockResolvedValue(undefined);

      await AuthService.changeEmail(password, newEmail);

      expect(firebase.EmailAuthProvider.credential).toHaveBeenCalledWith(
        mockUser.email,
        password
      );
      expect(firebase.reauthenticateWithCredential).toHaveBeenCalledWith(
        mockUser,
        mockCredential
      );
      expect(firebase.verifyBeforeUpdateEmail).toHaveBeenCalledWith(mockUser, newEmail);
    });

    it('hauria de fallar si no hi ha usuari', async () => {
      mockAuth.currentUser = null;

      await expect(AuthService.changeEmail(password, newEmail)).rejects.toThrow(
        'No hi ha cap usuari autenticat'
      );
    });

    it('hauria de propagar errors de verifyBeforeUpdateEmail', async () => {
      mockAuth.currentUser = mockUser;
      const mockCredential = { providerId: 'password' };
      (firebase.EmailAuthProvider.credential as jest.Mock).mockReturnValue(mockCredential);
      (firebase.reauthenticateWithCredential as jest.Mock).mockResolvedValue(undefined);
      const error = new Error('auth/email-already-in-use');
      (firebase.verifyBeforeUpdateEmail as jest.Mock).mockRejectedValue(error);

      await expect(AuthService.changeEmail(password, newEmail)).rejects.toThrow(error);
    });
  });

  describe('authErrorKey', () => {
    it('explica per què el servidor no crea el perfil', () => {
      expect(authErrorKey('app_check_failed')).toBe('contentErrors.appCheckFailed');
      expect(authErrorKey('rate_limited')).toBe('contentErrors.rateLimited');
      expect(authErrorKey('temporarily_blocked')).toBe('contentErrors.temporarilyBlocked');
      expect(authErrorKey(NO_NETWORK_CODE)).toBe('auth.errors.networkError');
    });

    it('hauria de retornar claus de traducció correctes per errors coneguts', () => {
      expect(authErrorKey('auth/email-already-in-use')).toBe(
        'auth.errors.emailInUse'
      );
      expect(authErrorKey('auth/invalid-email')).toBe(
        'auth.errors.invalidEmail'
      );
      expect(authErrorKey('auth/weak-password')).toBe(
        'auth.errors.weakPassword'
      );
      expect(authErrorKey('auth/user-disabled')).toBe(
        'auth.errors.userDisabled'
      );
      expect(authErrorKey('auth/user-not-found')).toBe(
        'auth.errors.invalidCredentials'
      );
      expect(authErrorKey('auth/wrong-password')).toBe(
        'auth.errors.invalidCredentials'
      );
      expect(authErrorKey('auth/too-many-requests')).toBe(
        'auth.errors.tooManyRequests'
      );
      expect(authErrorKey('auth/network-request-failed')).toBe(
        'auth.errors.networkError'
      );
      expect(authErrorKey('GOOGLE_SIGNIN_NOT_AVAILABLE')).toBe(
        'auth.errors.googleSigninNotAvailable'
      );
    });

    it('hauria de retornar clau genèrica per errors desconeguts', () => {
      expect(authErrorKey('unknown-error')).toBe('auth.errors.generic');
      expect(authErrorKey('custom/error')).toBe('auth.errors.generic');
      expect(authErrorKey('')).toBe('auth.errors.generic');
    });
  });

  describe('isGoogleSignInAvailable', () => {
    it('hauria de retornar true si Google Sign In està disponible', () => {
      expect(AuthService.isGoogleSignInAvailable()).toBe(true);
    });
  });
});
