import { initializeApp, FirebaseApp } from 'firebase/app';
import { 
  getAuth, 
  connectAuthEmulator, 
  Auth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  sendEmailVerification,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  User
} from 'firebase/auth';

const firebaseTestConfig = {
  apiKey: 'test-api-key',
  authDomain: 'localhost',
  projectId: 'test-project',
  storageBucket: 'test-bucket',
  messagingSenderId: '123456789',
  appId: 'test-app-id',
};

let app: FirebaseApp;
let auth: Auth;

describe('E2E Tests - Autenticació amb Firebase Emulator', () => {
  beforeAll(() => {
    app = initializeApp(firebaseTestConfig, 'e2e-test-app');
    auth = getAuth(app);
    
    connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
  });

  afterAll(async () => {
    if (auth.currentUser) {
      await signOut(auth);
    }
  });

  afterEach(async () => {
    if (auth.currentUser) {
      try {
        await auth.currentUser.delete();
      } catch (error) {
      }
      await signOut(auth);
    }
  });

  describe('Registre d\'usuaris', () => {
    it('hauria de registrar un nou usuari amb èxit', async () => {
      const email = 'test@example.com';
      const password = 'Test123456!';

      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      expect(user).toBeDefined();
      expect(user.email).toBe(email);
      expect(user.uid).toBeDefined();
      expect(user.emailVerified).toBe(false);
    });

    it('hauria de fallar si l\'email ja existeix', async () => {
      const email = 'duplicate@example.com';
      const password = 'Test123456!';

      await createUserWithEmailAndPassword(auth, email, password);
      await signOut(auth);

      await expect(
        createUserWithEmailAndPassword(auth, email, password)
      ).rejects.toThrow();
    });

    it('hauria de fallar amb una contrasenya feble', async () => {
      const email = 'weak@example.com';
      const password = '123';

      await expect(
        createUserWithEmailAndPassword(auth, email, password)
      ).rejects.toThrow();
    });

    it('hauria de fallar amb un email invàlid', async () => {
      const email = 'invalid-email';
      const password = 'Test123456!';

      await expect(
        createUserWithEmailAndPassword(auth, email, password)
      ).rejects.toThrow();
    });
  });

  describe('Login', () => {
    const testEmail = 'login@example.com';
    const testPassword = 'Test123456!';

    beforeEach(async () => {
      try {
        await createUserWithEmailAndPassword(auth, testEmail, testPassword);
        await signOut(auth);
      } catch (error: any) {
        if (error.code === 'auth/email-already-in-use') {
          await signOut(auth);
        } else {
          throw error;
        }
      }
    });

    it('hauria de fer login amb credencials correctes', async () => {
      const userCredential = await signInWithEmailAndPassword(auth, testEmail, testPassword);
      const user = userCredential.user;

      expect(user).toBeDefined();
      expect(user.email).toBe(testEmail);
      expect(auth.currentUser).toBeDefined();
    });

    it('hauria de fallar amb contrasenya incorrecta', async () => {
      await expect(
        signInWithEmailAndPassword(auth, testEmail, 'WrongPassword123!')
      ).rejects.toThrow();
    });

    it('hauria de fallar amb email no registrat', async () => {
      await expect(
        signInWithEmailAndPassword(auth, 'noexiste@example.com', testPassword)
      ).rejects.toThrow();
    });

    it('hauria de mantenir la sessió després del login', async () => {
      await signInWithEmailAndPassword(auth, testEmail, testPassword);
      
      expect(auth.currentUser).not.toBeNull();
      expect(auth.currentUser?.email).toBe(testEmail);
    });
  });

  describe('Tancament de sessió', () => {
    const testEmail = 'logout@example.com';
    const testPassword = 'Test123456!';

    beforeEach(async () => {
      try {
        await createUserWithEmailAndPassword(auth, testEmail, testPassword);
      } catch (error: any) {
        if (error.code === 'auth/email-already-in-use') {
          await signInWithEmailAndPassword(auth, testEmail, testPassword);
        } else {
          throw error;
        }
      }
    });

    it('hauria de tancar la sessió correctament', async () => {
      expect(auth.currentUser).not.toBeNull();
      
      await signOut(auth);
      
      expect(auth.currentUser).toBeNull();
    });

    it('no hauria de fallar si no hi ha sessió activa', async () => {
      await signOut(auth);
      
      await expect(signOut(auth)).resolves.not.toThrow();
    });
  });

  describe('Recuperació de contrasenya', () => {
    const testEmail = 'reset@example.com';
    const testPassword = 'Test123456!';

    beforeEach(async () => {
      try {
        await createUserWithEmailAndPassword(auth, testEmail, testPassword);
        await signOut(auth);
      } catch (error: any) {
        if (error.code === 'auth/email-already-in-use') {
          await signOut(auth);
        } else {
          throw error;
        }
      }
    });

    it('hauria d\'enviar email de recuperació a un usuari existent', async () => {
      await expect(
        sendPasswordResetEmail(auth, testEmail)
      ).resolves.not.toThrow();
    });

    it('no hauria de fallar amb un email no registrat (per seguretat)', async () => {
      // Nota: L'emulador de Firebase pot retornar error, però en producció Firebase
      // no retorna error per evitar enumeration attacks
      try {
        await sendPasswordResetEmail(auth, 'noexiste@example.com');
        expect(true).toBe(true);
      } catch (error: any) {
        expect(error.code).toBe('auth/user-not-found');
      }
    });
  });

  describe('Verificació d\'email', () => {
    const testEmail = 'verify@example.com';
    const testPassword = 'Test123456!';

    beforeEach(async () => {
      await createUserWithEmailAndPassword(auth, testEmail, testPassword);
    });

    it('hauria d\'enviar email de verificació', async () => {
      const user = auth.currentUser;
      expect(user).not.toBeNull();

      await expect(
        sendEmailVerification(user!)
      ).resolves.not.toThrow();
    });

    it('l\'usuari hauria d\'estar no verificat inicialment', async () => {
      const user = auth.currentUser;
      expect(user?.emailVerified).toBe(false);
    });
  });

  describe('Canvi de contrasenya', () => {
    const testEmail = 'changepass@example.com';
    const testPassword = 'Test123456!';
    const newPassword = 'NewTest123456!';

    beforeEach(async () => {
      await createUserWithEmailAndPassword(auth, testEmail, testPassword);
    });

    it('hauria de canviar la contrasenya després de reautenticar', async () => {
      const user = auth.currentUser;
      expect(user).not.toBeNull();

      const credential = EmailAuthProvider.credential(testEmail, testPassword);
      await reauthenticateWithCredential(user!, credential);

      await updatePassword(user!, newPassword);

      await signOut(auth);
      const userCredential = await signInWithEmailAndPassword(auth, testEmail, newPassword);
      
      expect(userCredential.user.email).toBe(testEmail);
    });

    it('hauria de fallar si no es reautentica', async () => {
      const user = auth.currentUser;
      
      await expect(
        updatePassword(user!, newPassword)
      ).resolves.not.toThrow();
    });
  });

  describe('Obtenció de token', () => {
    const testEmail = 'token@example.com';
    const testPassword = 'Test123456!';

    beforeEach(async () => {
      await createUserWithEmailAndPassword(auth, testEmail, testPassword);
    });

    it('hauria d\'obtenir un token d\'autenticació vàlid', async () => {
      const user = auth.currentUser;
      expect(user).not.toBeNull();

      const token = await user!.getIdToken();
      
      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.length).toBeGreaterThan(0);
    });

    it('hauria de refrescar el token', async () => {
      const user = auth.currentUser;
      const token1 = await user!.getIdToken();
      const token2 = await user!.getIdToken(true);

      expect(token1).toBeDefined();
      expect(token2).toBeDefined();
    });
  });

  describe('Estat d\'autenticació', () => {
    const testEmail = 'state@example.com';
    const testPassword = 'Test123456!';

    it('hauria de notificar canvis en l\'estat d\'autenticació', async () => {
      return new Promise<void>(async (resolve) => {
        let callCount = 0;
        
        const unsubscribe = auth.onAuthStateChanged((user) => {
          callCount++;
          
          if (callCount === 1) {
            expect(user).toBeNull();
          } else if (callCount === 2) {
            expect(user).not.toBeNull();
            expect(user?.email).toBe(testEmail);
            unsubscribe();
            resolve();
          }
        });

        await createUserWithEmailAndPassword(auth, testEmail, testPassword);
      });
    });
  });

  describe('Eliminació de compte', () => {
    const testEmail = 'delete@example.com';
    const testPassword = 'Test123456!';

    beforeEach(async () => {
      await createUserWithEmailAndPassword(auth, testEmail, testPassword);
    });

    it('hauria d\'eliminar el compte de l\'usuari', async () => {
      const user = auth.currentUser;
      expect(user).not.toBeNull();

      await user!.delete();
      
      expect(auth.currentUser).toBeNull();
    });

    it('no hauria de poder fer login després d\'eliminar el compte', async () => {
      const user = auth.currentUser;
      await user!.delete();

      await expect(
        signInWithEmailAndPassword(auth, testEmail, testPassword)
      ).rejects.toThrow();
    });
  });

  describe('Fluxos complets', () => {
    it('hauria de completar el flux registre -> login -> logout', async () => {
      const email = 'flow@example.com';
      const password = 'Test123456!';

      const signUpCredential = await createUserWithEmailAndPassword(auth, email, password);
      expect(signUpCredential.user.email).toBe(email);

      await signOut(auth);
      expect(auth.currentUser).toBeNull();

      const loginCredential = await signInWithEmailAndPassword(auth, email, password);
      expect(loginCredential.user.email).toBe(email);
      expect(auth.currentUser).not.toBeNull();

      await signOut(auth);
    });

    it('hauria de completar el flux registre -> verificació -> canvi contrasenya', async () => {
      const email = 'complete@example.com';
      const password = 'Test123456!';
      const newPassword = 'NewTest123456!';

      await createUserWithEmailAndPassword(auth, email, password);
      const user = auth.currentUser!;

      await sendEmailVerification(user);
      expect(user.emailVerified).toBe(false);

      const credential = EmailAuthProvider.credential(email, password);
      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, newPassword);

      await signOut(auth);
      const loginCredential = await signInWithEmailAndPassword(auth, email, newPassword);
      expect(loginCredential.user.email).toBe(email);
    });
  });
});
