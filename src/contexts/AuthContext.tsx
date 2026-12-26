import React, { createContext, useState, useEffect, useContext, useRef, ReactNode } from 'react';
import { sessionRepository, userRepository, type SessionUser } from '../repositories';
import { User, Location } from '../models';
import { applyAccountLanguage, forgetLanguageChoice, keepLanguageChoice, LanguageCode } from '../i18n';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../config/queryClient';
import { resetSessionRights } from '../services/mediaSession';
import { PATIENCE } from '../services/serverStatus';
import { forgetProfile, keepUser, readUser } from '../services/profileCopy';
import { hasVerifiedEmail } from '../utils/verifiedSession';

interface AuthContextType {
  firebaseUser: SessionUser | null;
  backendUser: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isOfflineMode: boolean;
  authToken: string | null;
  favouriteRefugeIds: string[];
  visitedRefugeIds: string[];
  setFavouriteRefugeIds: React.Dispatch<React.SetStateAction<string[]>>;
  setVisitedRefugeIds: React.Dispatch<React.SetStateAction<string[]>>;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  signup: (email: string, password: string, username: string, language: string, birthDate?: string) => Promise<void>;
  /** Confirma l'edat mínima (usuaris existents i de Google). Llança ApiError `underage` si < 16 */
  confirmAge: (birthDate: string) => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: (password?: string) => Promise<void>;
  refreshToken: () => Promise<string | null>;
  reloadUser: () => Promise<void>;
  /** Torna `null` si no s'ha pogut. */
  refreshUserData: () => Promise<User | null>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  changeEmail: (password: string, newEmail: string) => Promise<void>;
  updateUsername: (newUsername: string) => Promise<void>;
  enterOfflineMode: () => void;
  exitOfflineMode: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/** L'app agafa l'idioma del compte. Si en aquest telèfon se n'ha triat un que el compte no té, el torna a provar de desar. */
async function syncLanguage(uid: string, accountLanguage?: string) {
  const pending = await applyAccountLanguage(accountLanguage);
  if (!pending) return;
  void userRepository.update(uid, { language: pending }).then((saved) => (saved ? forgetLanguageChoice() : undefined)).catch(() => undefined);
}

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const queryClient = useQueryClient();
  const [firebaseUser, setFirebaseUser] = useState<SessionUser | null>(null);
  const [backendUser, setBackendUser] = useState<User | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isOfflineMode, setIsOfflineMode] = useState(false);
  const [favouriteRefugeIds, setFavouriteRefugeIds] = useState<string[]>([]);
  const [visitedRefugeIds, setVisitedRefugeIds] = useState<string[]>([]);
  /** De qui és la sessió ara mateix: una resposta lenta d'un altre compte s'ha de descartar. */
  const sessionUid = useRef<string | null>(null);

  const showUser = (user: User | null) => {
    setBackendUser(user);
    setFavouriteRefugeIds(user?.favourite_refuges || []);
    setVisitedRefugeIds(user?.visited_refuges || []);
  };

  useEffect(() => {
    if (backendUser && backendUser.uid === firebaseUser?.uid) void keepUser({ ...backendUser, favourite_refuges: favouriteRefugeIds, visited_refuges: visitedRefugeIds });
  }, [backendUser, favouriteRefugeIds, firebaseUser, visitedRefugeIds]);

  // Subscriure's als canvis d'autenticació de Firebase
  useEffect(() => {
    // El que arriba quan ja s'ha tancat la sessió, o n'hi ha una altra, no compta
    let current: SessionUser | null = null;
    const load = async (user: SessionUser, copy: User | null) => {
      try {
        const token = await user.getIdToken();
        if (current !== user) return;
        setAuthToken(token);
        let userData = await userRepository.getById(user.uid, token);
        // Un compte acabat de crear pot trigar uns segons a ser al servidor
        for (let retries = 0; !userData && !copy && retries < 3; retries += 1) {
          await new Promise(resolve => setTimeout(resolve, 1000));
          if (current !== user) return;
          userData = await userRepository.getById(user.uid, token);
        }
        if (current !== user) return;
        if (userData) {
          showUser(userData);
          await syncLanguage(user.uid, userData.language);
        } else if (!copy) {
          showUser(null);
        }
      } catch (error) {
        console.error('Error carregant dades d\'usuari:', error);
        if (current === user && !copy) setBackendUser(null);
      }
    };
    const unsubscribe = sessionRepository.onChange(async (user) => {
      const previous = sessionUid.current;
      sessionUid.current = user?.uid ?? null;
      current = user;
      // Les dades d'un compte no les ha de veure el següent. Es fa aquí i no al logout perquè una
      // sessió invàlida també es tanca sola
      if (previous && previous !== sessionUid.current) {
        queryClient.clear();
        showUser(null);
      }
      setFirebaseUser(user);
      if (user) {
        // Amb la còpia del telèfon no cal esperar el servidor, i sense connexió és l'únic que hi ha
        const copy = await readUser(user.uid);
        if (current !== user) return;
        if (copy) {
          showUser(copy);
          void load(user, copy);
        } else {
          // Si el servidor no contesta s'obre igualment: cada pantalla ja diu què li falta
          let limit: ReturnType<typeof setTimeout> | undefined;
          await Promise.race([load(user, null), new Promise((resolve) => { limit = setTimeout(resolve, PATIENCE); })]);
          clearTimeout(limit);
          if (current !== user) return;
        }
      } else {
        setAuthToken(null);
        showUser(null);
        void forgetProfile();
      }
      setIsLoading(false);
    });

    return () => {
      current = null;
      unsubscribe();
    };
  }, []);

  // Firebase només avisa quan canvia d'usuari: si torna a entrar el mateix (acaba de verificar el correu), cal rellegir-lo
  const readSession = () => {
    const user = sessionRepository.currentUser();
    if (user) setFirebaseUser(user);
  };

  const login = async (email: string, password: string) => {
    await sessionRepository.signIn({ email, password });
    readSession();
  };

  const loginWithGoogle = async () => {
    await sessionRepository.signInWithGoogle();
    readSession();
  };

  const signup = async (email: string, password: string, username: string, language: string, birthDate?: string) => {
    await keepLanguageChoice(language as LanguageCode);
    await sessionRepository.signUp({ email, password, username, language, birthDate });
    // L'estat s'actualitzarà automàticament pel listener onAuthStateChange
  };

  const logout = async () => {
    // La declaració de drets de pujada és per sessió
    resetSessionRights();
    await sessionRepository.signOut();
    // L'idioma triat era d'aquest compte: no s'ha de desar al del següent que entri
    await forgetLanguageChoice();
    // L'estat s'actualitzarà automàticament pel listener onAuthStateChange
  };

  const deleteAccount = async (password?: string) => {
    await sessionRepository.deleteAccount(password);
    // La declaració de drets de pujada és per sessió (igual que al logout)
    resetSessionRights();
    // L'estat s'actualitzarà automàticament pel listener onAuthStateChange
  };

  const refreshToken = async (): Promise<string | null> => {
    const token = await sessionRepository.refreshToken();
    setAuthToken(token);
    return token;
  };

  const reloadUser = async () => {
    await sessionRepository.reload();
    if (firebaseUser) {
      const token = await firebaseUser.getIdToken(true);
      const userData = await userRepository.getById(firebaseUser.uid, token);
      if (sessionUid.current !== firebaseUser.uid) return;
      setAuthToken(token);
      
      if (userData) {
        showUser(userData);
        await syncLanguage(firebaseUser.uid, userData.language);
      }
    }
  };

  // Recarrega només les dades de l'usuari (sense refugis favorits/visitats)
  // Usada per a actualitzacions rápides de perfil sense fer múltiples crides API
  const refreshUserData = async () => {
    if (firebaseUser) {
      try {
        const userData = await userRepository.getById(firebaseUser.uid, authToken ?? undefined);
        if (userData && sessionUid.current === firebaseUser.uid) {
          showUser(userData);
          if (!backendUser) await syncLanguage(firebaseUser.uid, userData.language);
          return userData;
        }
      } catch (error) {
        console.error('Error refreshing user data:', error);
      }
    }
    return null;
  };

  const confirmAge = async (birthDate: string) => {
    if (!firebaseUser) {
      throw new Error('No user is logged in');
    }
    const updated = await userRepository.confirmAge(firebaseUser.uid, birthDate);
    // El backend retorna l'usuari serialitzat (age_confirmed: true); si no, actualització local
    setBackendUser((prev) =>
      updated ? { ...updated, age_confirmed: true } : prev ? { ...prev, age_confirmed: true } : prev
    );
    void queryClient.invalidateQueries({ queryKey: queryKeys.user(firebaseUser.uid) });
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    await sessionRepository.changePassword(currentPassword, newPassword);
  };

  const changeEmail = async (password: string, newEmail: string) => {
    await sessionRepository.changeEmail(password, newEmail);
  };

  const updateUsername = async (newUsername: string) => {
    if (!firebaseUser) {
      throw new Error('No user is logged in');
    }

    // Actualitzar nom d'usuari al backend
    const updatedUser = await userRepository.update(
      firebaseUser.uid,
      { username: newUsername },
      authToken || undefined
    );

    if (!updatedUser) {
      throw new Error('Failed to update username');
    }

    // Actualitzar l'estat local
    setBackendUser(updatedUser);
    
    // Invalidar tota la cache d'usuaris (detall, lots de participants, perfils...) perquè
    // arreu es mostri el nom nou
    void queryClient.invalidateQueries({ queryKey: queryKeys.users });
  };

  // Entrar en mode offline (permet accés sense autenticació)
  const enterOfflineMode = () => {
    setIsOfflineMode(true);
    setIsLoading(false);
  };

  // Sortir del mode offline i tornar al login
  const exitOfflineMode = async () => {
    setIsOfflineMode(false);
    // Forcçar logout si estava en mode offline
    if (!firebaseUser) {
      setBackendUser(null);
      setAuthToken(null);
      setFavouriteRefugeIds([]);
      setVisitedRefugeIds([]);
    }
  };



  const value: AuthContextType = {
    firebaseUser,
    backendUser,
    isLoading,
    isAuthenticated: hasVerifiedEmail(firebaseUser),
    isOfflineMode,
    authToken,
    favouriteRefugeIds,
    visitedRefugeIds,
    setFavouriteRefugeIds,
    setVisitedRefugeIds,
    login,
    loginWithGoogle,
    signup,
    confirmAge,
    logout,
    deleteAccount,
    refreshToken,
    reloadUser,
    refreshUserData,
    changePassword,
    changeEmail,
    updateUsername,
    enterOfflineMode,
    exitOfflineMode
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
