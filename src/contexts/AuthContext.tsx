import React, { createContext, useState, useEffect, useContext, useRef, ReactNode } from 'react';
import { sessionRepository, userRepository, type SessionUser } from '../repositories';
import { User } from '../models';
import { applyAccountLanguage, forgetLanguageChoice, keepLanguageChoice, LanguageCode } from '../i18n';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../config/queryClient';
import { PATIENCE } from '../services/serverStatus';
import { forgetProfile, keepUser, readUser } from '../services/profileCopy';
import { hasVerifiedEmail } from '../utils/verifiedSession';

interface AuthContextType {
  firebaseUser: SessionUser | null;
  backendUser: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isOfflineMode: boolean;
  favouriteRefugeIds: string[];
  visitedRefugeIds: string[];
  setFavouriteRefugeIds: React.Dispatch<React.SetStateAction<string[]>>;
  setVisitedRefugeIds: React.Dispatch<React.SetStateAction<string[]>>;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  signup: (email: string, password: string, username: string, language: string, birthDate?: string) => Promise<void>;
  confirmAge: (birthDate: string) => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: (password?: string) => Promise<void>;
  refreshUserData: () => Promise<User | null>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  changeEmail: (password: string, newEmail: string) => Promise<void>;
  updateUsername: (newUsername: string) => Promise<void>;
  enterOfflineMode: () => void;
  exitOfflineMode: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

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
  const [isLoading, setIsLoading] = useState(true);
  const [isOfflineMode, setIsOfflineMode] = useState(false);
  const [favouriteRefugeIds, setFavouriteRefugeIds] = useState<string[]>([]);
  const [visitedRefugeIds, setVisitedRefugeIds] = useState<string[]>([]);
  const sessionUid = useRef<string | null>(null);

  const showUser = (user: User | null) => {
    setBackendUser(user);
    setFavouriteRefugeIds(user?.favourite_refuges || []);
    setVisitedRefugeIds(user?.visited_refuges || []);
  };

  useEffect(() => {
    if (backendUser && backendUser.uid === firebaseUser?.uid) void keepUser({ ...backendUser, favourite_refuges: favouriteRefugeIds, visited_refuges: visitedRefugeIds });
  }, [backendUser, favouriteRefugeIds, firebaseUser, visitedRefugeIds]);

  useEffect(() => {
    let current: SessionUser | null = null;
    const load = async (user: SessionUser, copy: User | null) => {
      try {
        await user.getIdToken();
        if (current !== user) return;
        let userData = await userRepository.getById(user.uid);
        for (let retries = 0; !userData && !copy && retries < 3; retries += 1) {
          await new Promise(resolve => setTimeout(resolve, 1000));
          if (current !== user) return;
          userData = await userRepository.getById(user.uid);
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
      if (previous && previous !== sessionUid.current) {
        queryClient.clear();
        showUser(null);
      }
      setFirebaseUser(user);
      if (user) {
        const copy = await readUser(user.uid);
        if (current !== user) return;
        if (copy) {
          showUser(copy);
          void load(user, copy);
        } else {
          let limit: ReturnType<typeof setTimeout> | undefined;
          await Promise.race([load(user, null), new Promise((resolve) => { limit = setTimeout(resolve, PATIENCE); })]);
          clearTimeout(limit);
          if (current !== user) return;
        }
      } else {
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
  };

  const logout = async () => {
    await sessionRepository.signOut();
    await forgetLanguageChoice();
  };

  const deleteAccount = async (password?: string) => {
    await sessionRepository.deleteAccount(password);
  };

  const refreshUserData = async () => {
    if (firebaseUser) {
      try {
        const userData = await userRepository.getById(firebaseUser.uid);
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

    const updatedUser = await userRepository.update(firebaseUser.uid, { username: newUsername });

    if (!updatedUser) {
      throw new Error('Failed to update username');
    }

    setBackendUser(updatedUser);
    
    void queryClient.invalidateQueries({ queryKey: queryKeys.users });
  };

  const enterOfflineMode = () => {
    setIsOfflineMode(true);
    setIsLoading(false);
  };

  const exitOfflineMode = async () => {
    setIsOfflineMode(false);
    if (!firebaseUser) {
      showUser(null);
    }
  };



  const value: AuthContextType = {
    firebaseUser,
    backendUser,
    isLoading,
    isAuthenticated: hasVerifiedEmail(firebaseUser),
    isOfflineMode,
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
