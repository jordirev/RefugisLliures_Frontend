/**
 * Tests unitaris per al hook useAuth (del AuthContext)
 * 
 * Aquest fitxer cobreix:
 * - Accés al context d'autenticació
 * - Estats de l'usuari (firebaseUser, backendUser, isLoading, isAuthenticated)
 * - Funcions d'autenticació (login, signup, logout, etc.)
 * - Gestió de tokens
 * - Errors quan s'usa fora del provider
 */

import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { renderHook, act, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuth, AuthProvider } from '../../../contexts/AuthContext';
import { AuthService } from '../../../services/AuthService';
import { UsersService } from '../../../services/UsersService';
import { applyAccountLanguage } from '../../../i18n';

// Mocks
jest.mock('../../../services/AuthService');
jest.mock('../../../services/UsersService');
jest.mock('../../../i18n', () => ({
  applyAccountLanguage: jest.fn(async () => null),
  keepLanguageChoice: jest.fn(async () => undefined),
  forgetLanguageChoice: jest.fn(async () => undefined),
}));

const mockFirebaseUser = {
  uid: 'test-uid-123',
  email: 'test@example.com',
  emailVerified: true,
  getIdToken: jest.fn().mockResolvedValue('mock-token-123'),
};

const mockBackendUser = {
  uid: 'test-uid-123',
  username: 'testuser',
  email: 'test@example.com',
  language: 'ca',
  favourite_refuges: [1, 2, 3],
  visited_refuges: [1],
  renovations: [],
  num_shared_experiences: 2,
  num_renovated_refuges: 1,
  created_at: '2023-01-01T00:00:00Z',
};

describe('useAuth Hook', () => {
  let queryClient: QueryClient;

  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
  });

  const createWrapper = () => {
    return ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <AuthProvider>{children}</AuthProvider>
      </QueryClientProvider>
    );
  };

  // Note: Testing error when used outside provider is difficult with renderHook
  // as it wraps in a test component. This is better tested in integration tests.

  describe('Correu comprovat', () => {
    const session = (extra: object) => ({ uid: 'u1', email: 'Ona@example.com', emailVerified: false, providerData: [{ providerId: 'password', email: 'ona@example.com' }], getIdToken: jest.fn().mockResolvedValue('t'), ...extra });
    const startWith = async (user: object) => {
      (AuthService.onAuthStateChange as jest.Mock).mockImplementation((callback) => { callback(user); return jest.fn(); });
      const { result } = await renderHook(() => useAuth(), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.firebaseUser).toBeTruthy());
      return result;
    };

    it('un compte de Google hi entra encara que Firebase el desmarqui en afegir-hi una contrasenya', async () => {
      const google = { providerId: 'google.com', email: 'ona@example.com' };
      expect((await startWith(session({ providerData: [google, { providerId: 'password', email: 'ona@example.com' }] }))).current.isAuthenticated).toBe(true);
      expect((await startWith(session({ providerData: [{ ...google, email: 'altre@example.com' }] }))).current.isAuthenticated).toBe(false);
    });

    it('en tornar a entrar el mateix usuari després de verificar el correu, l\'app obre', async () => {
      const result = await startWith(session({}));
      expect(result.current.isAuthenticated).toBe(false);
      (AuthService.login as jest.Mock).mockResolvedValue(undefined);
      (AuthService.getCurrentUser as jest.Mock).mockReturnValue(session({ emailVerified: true }));
      await act(async () => { await result.current.login('ona@example.com', 'x'); });
      expect(result.current.isAuthenticated).toBe(true);
    });
  });

  describe('Estat inicial', () => {
    it('hauria de tenir l\'estat inicial correcte', async () => {
      (AuthService.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
        callback(null);
        return jest.fn(); // unsubscribe function
      });

      const { result } = await renderHook(() => useAuth(), { wrapper: createWrapper() });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.firebaseUser).toBeNull();
      expect(result.current.backendUser).toBeNull();
      expect(result.current.isAuthenticated).toBe(false);
      expect(result.current.authToken).toBeNull();
    });

    it('hauria de proporcionar totes les funcions d\'autenticació', async () => {
      (AuthService.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
        callback(null);
        return jest.fn();
      });

      const { result } = await renderHook(() => useAuth(), { wrapper: createWrapper() });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(typeof result.current.login).toBe('function');
      expect(typeof result.current.loginWithGoogle).toBe('function');
      expect(typeof result.current.signup).toBe('function');
      expect(typeof result.current.logout).toBe('function');
      expect(typeof result.current.deleteAccount).toBe('function');
      expect(typeof result.current.refreshToken).toBe('function');
      expect(typeof result.current.reloadUser).toBe('function');
      expect(typeof result.current.changePassword).toBe('function');
      expect(typeof result.current.changeEmail).toBe('function');
      expect(typeof result.current.updateUsername).toBe('function');
    });
  });

  describe('Autenticació amb usuari', () => {
    it('hauria de carregar l\'usuari quan està autenticat', async () => {
      (UsersService.getUserByUid as jest.Mock).mockResolvedValue(mockBackendUser);

      (AuthService.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
        setTimeout(() => callback(mockFirebaseUser), 0);
        return jest.fn();
      });

      const { result } = await renderHook(() => useAuth(), { wrapper: createWrapper() });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await waitFor(() => {
        expect(result.current.firebaseUser).toEqual(mockFirebaseUser);
        expect(result.current.backendUser).toEqual(mockBackendUser);
        expect(result.current.isAuthenticated).toBe(true);
        expect(result.current.authToken).toBe('mock-token-123');
      });
    });

    it('hauria de canviar l\'idioma segons l\'usuari del backend', async () => {
      (UsersService.getUserByUid as jest.Mock).mockResolvedValue(mockBackendUser);

      (AuthService.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
        setTimeout(() => callback(mockFirebaseUser), 0);
        return jest.fn();
      });

      await renderHook(() => useAuth(), { wrapper: createWrapper() });

      await waitFor(() => {
        expect(applyAccountLanguage).toHaveBeenCalledWith('ca');
      });
    });

    it('hauria de marcar isAuthenticated com true només si emailVerified és true', async () => {
      const unverifiedUser = {
        ...mockFirebaseUser,
        emailVerified: false,
      };

      (UsersService.getUserByUid as jest.Mock).mockResolvedValue(mockBackendUser);

      (AuthService.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
        setTimeout(() => callback(unverifiedUser), 0);
        return jest.fn();
      });

      const { result } = await renderHook(() => useAuth(), { wrapper: createWrapper() });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await waitFor(() => {
        expect(result.current.firebaseUser).toBeTruthy();
        expect(result.current.isAuthenticated).toBe(false);
      });
    });
  });

  describe('Funció login', () => {
    it('hauria de cridar AuthService.login amb les credencials correctes', async () => {
      (AuthService.login as jest.Mock).mockResolvedValue(mockFirebaseUser);
      (AuthService.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
        callback(null);
        return jest.fn();
      });

      const { result } = await renderHook(() => useAuth(), { wrapper: createWrapper() });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await act(async () => {
        await result.current.login('test@example.com', 'password123');
      });

      expect(AuthService.login).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
      });
    });

    it('hauria de gestionar errors de login', async () => {
      const loginError = new Error('Invalid credentials');
      (AuthService.login as jest.Mock).mockRejectedValue(loginError);
      (AuthService.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
        callback(null);
        return jest.fn();
      });

      const { result } = await renderHook(() => useAuth(), { wrapper: createWrapper() });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await expect(
        act(async () => {
          await result.current.login('test@example.com', 'wrongpassword');
        })
      ).rejects.toThrow('Invalid credentials');
    });
  });

  describe('Funció loginWithGoogle', () => {
    it('hauria de cridar AuthService.loginWithGoogle', async () => {
      (AuthService.loginWithGoogle as jest.Mock).mockResolvedValue(mockFirebaseUser);
      (AuthService.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
        callback(null);
        return jest.fn();
      });

      const { result } = await renderHook(() => useAuth(), { wrapper: createWrapper() });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await act(async () => {
        await result.current.loginWithGoogle();
      });

      expect(AuthService.loginWithGoogle).toHaveBeenCalled();
    });

    it('hauria de gestionar errors de loginWithGoogle', async () => {
      const googleError = new Error('Google login failed');
      (AuthService.loginWithGoogle as jest.Mock).mockRejectedValue(googleError);
      (AuthService.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
        callback(null);
        return jest.fn();
      });

      const { result } = await renderHook(() => useAuth(), { wrapper: createWrapper() });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await expect(
        act(async () => {
          await result.current.loginWithGoogle();
        })
      ).rejects.toThrow('Google login failed');
    });
  });

  describe('Funció signup', () => {
    it('hauria de cridar AuthService.signUp amb les dades correctes', async () => {
      (AuthService.signUp as jest.Mock).mockResolvedValue(undefined);
      (AuthService.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
        callback(null);
        return jest.fn();
      });

      const { result } = await renderHook(() => useAuth(), { wrapper: createWrapper() });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await act(async () => {
        await result.current.signup('newuser@example.com', 'password123', 'newuser', 'ca');
      });

      expect(AuthService.signUp).toHaveBeenCalledWith({
        email: 'newuser@example.com',
        password: 'password123',
        username: 'newuser',
        language: 'ca',
      });
    });

    it('hauria de gestionar errors de signup', async () => {
      const signupError = new Error('Email already in use');
      (AuthService.signUp as jest.Mock).mockRejectedValue(signupError);
      (AuthService.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
        callback(null);
        return jest.fn();
      });

      const { result } = await renderHook(() => useAuth(), { wrapper: createWrapper() });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await expect(
        act(async () => {
          await result.current.signup('existing@example.com', 'password', 'user', 'ca');
        })
      ).rejects.toThrow('Email already in use');
    });
  });

  describe('Funció logout', () => {
    it('hauria de cridar AuthService.logout', async () => {
      (AuthService.logout as jest.Mock).mockResolvedValue(undefined);
      (AuthService.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
        callback(null);
        return jest.fn();
      });

      const { result } = await renderHook(() => useAuth(), { wrapper: createWrapper() });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await act(async () => {
        await result.current.logout();
      });

      expect(AuthService.logout).toHaveBeenCalled();
    });
  });

  describe('Funció deleteAccount', () => {
    it('hauria de cridar AuthService.deleteAccount', async () => {
      (AuthService.deleteAccount as jest.Mock).mockResolvedValue(undefined);
      (AuthService.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
        callback(null);
        return jest.fn();
      });

      const { result } = await renderHook(() => useAuth(), { wrapper: createWrapper() });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await act(async () => {
        await result.current.deleteAccount();
      });

      expect(AuthService.deleteAccount).toHaveBeenCalled();
    });
  });

  describe('Funció refreshToken', () => {
    it('hauria de cridar AuthService.getAuthToken amb force=true', async () => {
      (AuthService.getAuthToken as jest.Mock).mockResolvedValue('new-token-456');
      (AuthService.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
        callback(null);
        return jest.fn();
      });

      const { result } = await renderHook(() => useAuth(), { wrapper: createWrapper() });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      let newToken: string | null = null;
      await act(async () => {
        newToken = await result.current.refreshToken();
      });

      expect(AuthService.getAuthToken).toHaveBeenCalledWith(true);
      expect(newToken).toBe('new-token-456');
    });

    it('hauria d\'actualitzar authToken en l\'estat', async () => {
      (AuthService.getAuthToken as jest.Mock).mockResolvedValue('refreshed-token');
      (AuthService.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
        callback(null);
        return jest.fn();
      });

      const { result } = await renderHook(() => useAuth(), { wrapper: createWrapper() });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await act(async () => {
        await result.current.refreshToken();
      });

      await waitFor(() => {
        expect(result.current.authToken).toBe('refreshed-token');
      });
    });
  });

  describe('Funció reloadUser', () => {
    it('hauria de recarregar les dades de l\'usuari', async () => {
      const updatedBackendUser = {
        ...mockBackendUser,
        username: 'updateduser',
        num_shared_experiences: 10,
      };

      (AuthService.reloadUser as jest.Mock).mockResolvedValue(undefined);
      (AuthService.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
        callback(mockFirebaseUser);
        return jest.fn();
      });
      (UsersService.getUserByUid as jest.Mock)
        .mockResolvedValueOnce(mockBackendUser)
        .mockResolvedValueOnce(updatedBackendUser);

      const { result } = await renderHook(() => useAuth(), { wrapper: createWrapper() });

      await waitFor(() => {
        expect(result.current.backendUser?.username).toBe('testuser');
      });

      await act(async () => {
        await result.current.reloadUser();
      });

      await waitFor(() => {
        expect(result.current.backendUser?.username).toBe('updateduser');
        expect(result.current.backendUser?.num_shared_experiences).toBe(10);
      });
    });
  });

  describe('Funció changePassword', () => {
    it('hauria de cridar AuthService.changePassword', async () => {
      (AuthService.changePassword as jest.Mock).mockResolvedValue(undefined);
      (AuthService.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
        callback(null);
        return jest.fn();
      });

      const { result } = await renderHook(() => useAuth(), { wrapper: createWrapper() });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await act(async () => {
        await result.current.changePassword('oldpassword', 'newpassword');
      });

      expect(AuthService.changePassword).toHaveBeenCalledWith('oldpassword', 'newpassword');
    });
  });

  describe('Funció changeEmail', () => {
    it('hauria de cridar AuthService.changeEmail', async () => {
      (AuthService.changeEmail as jest.Mock).mockResolvedValue(undefined);
      (AuthService.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
        callback(null);
        return jest.fn();
      });

      const { result } = await renderHook(() => useAuth(), { wrapper: createWrapper() });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await act(async () => {
        await result.current.changeEmail('password123', 'newemail@example.com');
      });

      expect(AuthService.changeEmail).toHaveBeenCalledWith('password123', 'newemail@example.com');
    });
  });

  describe('Funció updateUsername', () => {
    it('hauria d\'actualitzar el nom d\'usuari al backend', async () => {
      const updatedUser = { ...mockBackendUser, username: 'newusername' };

      (UsersService.updateUser as jest.Mock).mockResolvedValue(updatedUser);
      (AuthService.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
        callback(mockFirebaseUser);
        return jest.fn();
      });
      (UsersService.getUserByUid as jest.Mock).mockResolvedValue(mockBackendUser);

      const { result } = await renderHook(() => useAuth(), { wrapper: createWrapper() });

      await waitFor(() => {
        expect(result.current.backendUser).toBeTruthy();
      });

      await act(async () => {
        await result.current.updateUsername('newusername');
      });

      expect(UsersService.updateUser).toHaveBeenCalledWith(
        'test-uid-123',
        { username: 'newusername' },
        'mock-token-123'
      );

      await waitFor(() => {
        expect(result.current.backendUser?.username).toBe('newusername');
      });
    });

    it('hauria de llançar error si no hi ha usuari autenticat', async () => {
      (AuthService.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
        callback(null);
        return jest.fn();
      });

      const { result } = await renderHook(() => useAuth(), { wrapper: createWrapper() });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await expect(
        act(async () => {
          await result.current.updateUsername('newusername');
        })
      ).rejects.toThrow('No user is logged in');
    });

    it('hauria de llançar error si l\'actualització falla', async () => {
      (UsersService.updateUser as jest.Mock).mockResolvedValue(null);
      (AuthService.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
        callback(mockFirebaseUser);
        return jest.fn();
      });
      (UsersService.getUserByUid as jest.Mock).mockResolvedValue(mockBackendUser);

      const { result } = await renderHook(() => useAuth(), { wrapper: createWrapper() });

      await waitFor(() => {
        expect(result.current.backendUser).toBeTruthy();
      });

      await expect(
        act(async () => {
          await result.current.updateUsername('newusername');
        })
      ).rejects.toThrow('El servidor no ha pogut completar la petició');
    });
  });

  describe('Gestió d\'errors de càrrega d\'usuari', () => {
    it('hauria de gestionar errors quan no es pot carregar l\'usuari del backend', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      (UsersService.getUserByUid as jest.Mock).mockRejectedValue(
        new Error('Backend error')
      );

      (AuthService.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
        setTimeout(() => callback(mockFirebaseUser), 0);
        return jest.fn();
      });

      const { result } = await renderHook(() => useAuth(), { wrapper: createWrapper() });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await waitFor(() => {
        expect(result.current.firebaseUser).toEqual(mockFirebaseUser);
        expect(result.current.backendUser).toBeNull();
      });

      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });
  });

  describe('Còpia del perfil al telèfon', () => {
    let session: (user: object | null) => Promise<void>;
    const open = async () => {
      (AuthService.onAuthStateChange as jest.Mock).mockImplementation((callback) => { session = callback; return jest.fn(); });
      return renderHook(() => useAuth(), { wrapper: createWrapper() });
    };
    const enter = (user: object | null) => act(async () => { await session(user); });
    const visitOnce = async () => {
      (UsersService.getUserByUid as jest.Mock).mockResolvedValue(mockBackendUser);
      const { unmount } = await open();
      await enter(mockFirebaseUser);
      await unmount();
    };

    it('sense connexió surt l\'última còpia, amb els refugis desats, i no s\'hi espera', async () => {
      await visitOnce();
      (UsersService.getUserByUid as jest.Mock).mockClear().mockResolvedValue(null);
      const { result } = await open();
      await enter(mockFirebaseUser);
      expect(result.current.isLoading).toBe(false);
      expect(result.current.backendUser?.username).toBe('testuser');
      expect(result.current.favouriteRefugeIds).toEqual([1, 2, 3]);
      expect(UsersService.getUserByUid).toHaveBeenCalledTimes(1);
    });

    it('quan el servidor contesta, mana el que diu', async () => {
      await visitOnce();
      (UsersService.getUserByUid as jest.Mock).mockResolvedValue({ ...mockBackendUser, username: 'nou' });
      const { result } = await open();
      await enter(mockFirebaseUser);
      await waitFor(() => expect(result.current.backendUser?.username).toBe('nou'));
    });

    it('un altre compte no la veu, i en tancar la sessió s\'esborra', async () => {
      await visitOnce();
      (UsersService.getUserByUid as jest.Mock).mockRejectedValue(new Error('sense xarxa'));
      jest.spyOn(console, 'error').mockImplementation();
      const { result } = await open();
      await enter({ ...mockFirebaseUser, uid: 'altre' });
      expect(result.current.backendUser).toBeNull();
      await enter(null);
      await enter(mockFirebaseUser);
      expect(result.current.backendUser).toBeNull();
    });

    it('una resposta que arriba després de tancar la sessió no torna a ensenyar el compte', async () => {
      await visitOnce();
      let answer!: (user: unknown) => void;
      (UsersService.getUserByUid as jest.Mock).mockImplementation(() => new Promise((resolve) => { answer = resolve; }));
      const { result } = await open();
      await enter(mockFirebaseUser);
      await enter(null);
      await act(async () => { answer(mockBackendUser); });
      expect(result.current.backendUser).toBeNull();
      expect(await AsyncStorage.getItem('@refugis_profile')).toBeNull();
    });
  });

  describe('Retry logic per usuari nou', () => {
    it('hauria de fer retry quan l\'usuari encara no està al backend', async () => {
      jest.useFakeTimers();

      (UsersService.getUserByUid as jest.Mock)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(mockBackendUser);

      (AuthService.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
        setTimeout(() => callback(mockFirebaseUser), 0);
        return jest.fn();
      });

      const { result } = await renderHook(() => useAuth(), { wrapper: createWrapper() });

      // Esperar a que es processi el primer intent
      await act(async () => {
        jest.runOnlyPendingTimers();
      });

      // Avançar els timers per simular el retry
      await act(async () => {
        jest.advanceTimersByTime(1000);
      });

      await act(async () => {
        jest.advanceTimersByTime(1000);
      });

      await waitFor(() => {
        expect(result.current.backendUser).toEqual(mockBackendUser);
      });

      expect(UsersService.getUserByUid).toHaveBeenCalledTimes(3);

      jest.useRealTimers();
    });
  });

  // NOTE: Els tests de refugis favorits i visitats han estat eliminats
  // ja que ara es gestionen amb hooks separats (useFavourite i useVisited)
  // i no formen part de l'AuthContext.
});

describe('Canvi de compte', () => {
  const person = (uid: string) => ({ ...mockFirebaseUser, uid });

  it('buida les dades de l\'anterior i descarta les seves respostes tardanes', async () => {
    const client = new QueryClient();
    let session: (user: any) => Promise<void> = async () => undefined;
    (AuthService.onAuthStateChange as jest.Mock).mockImplementation((callback) => { session = callback; return jest.fn(); });
    let answerSlow: (user: any) => void = () => undefined;
    (UsersService.getUserByUid as jest.Mock).mockImplementation((uid: string) =>
      (uid === 'marta' ? new Promise((resolve) => { answerSlow = resolve; }) : Promise.resolve({ ...mockBackendUser, uid, username: uid })));
    const { result } = await renderHook(() => useAuth(), {
      wrapper: ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}><AuthProvider>{children}</AuthProvider></QueryClientProvider>,
    });

    await act(async () => { session(person('marta')); });
    client.setQueryData(['secret'], 'de la Marta');
    await act(async () => { await session(person('pau')); });
    expect(client.getQueryData(['secret'])).toBeUndefined();
    await act(async () => { answerSlow({ ...mockBackendUser, uid: 'marta', username: 'marta' }); });
    expect(result.current.backendUser?.username).toBe('pau');

    // El mateix compte una altra vegada no perd res; en sortir, sí
    client.setQueryData(['secret'], 'd\'en Pau');
    await act(async () => { await session(person('pau')); });
    expect(client.getQueryData(['secret'])).toBe('d\'en Pau');
    await act(async () => { await session(null); });
    expect(client.getQueryData(['secret'])).toBeUndefined();
  });
});
