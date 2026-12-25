// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { 
  getAuth,
  initializeAuth,
  browserLocalPersistence,
  // @ts-ignore: només exportada al bundle de React Native (condició "react-native"), no als typings web
  getReactNativePersistence,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithCredential,
  signOut,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged,
  OAuthProvider,
  updatePassword,
  updateEmail,
  reauthenticateWithCredential,
  linkWithCredential,
  EmailAuthProvider,
  verifyBeforeUpdateEmail,
  fetchSignInMethodsForEmail
} from "firebase/auth";
import type { User as FirebaseUser } from "firebase/auth";
import { secureAuthStorage } from './secureAuthStorage';

// Importar variables d'entorn
import {
  FIREBASE_API_KEY,
  FIREBASE_AUTH_DOMAIN,
  FIREBASE_PROJECT_ID,
  FIREBASE_STORAGE_BUCKET,
  FIREBASE_MESSAGING_SENDER_ID,
  FIREBASE_APP_ID,
  FIREBASE_MEASUREMENT_ID
} from '@env';


// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: Constants.expoConfig.extra.firebaseApiKey,
  authDomain: Constants.expoConfig.extra.firebaseAuthDomain,
  projectId: Constants.expoConfig.extra.firebaseProjectId,
  storageBucket: Constants.expoConfig.extra.firebaseStorageBucket,
  messagingSenderId: Constants.expoConfig.extra.firebaseMessagingSenderId,
  appId: Constants.expoConfig.extra.firebaseAppId,
  measurementId: Constants.expoConfig.extra.firebaseMeasurementId
};

// Verificar que tenim els valors necessaris
if (!firebaseConfig.projectId || !firebaseConfig.apiKey || !firebaseConfig.appId) {
  console.error('Firebase configuration is missing required values!');
  console.error('Please check your .env file and ensure all required variables are set.');
  console.error('Required: FIREBASE_API_KEY, FIREBASE_PROJECT_ID, FIREBASE_APP_ID');
}

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Auth amb sessió persistent.
// Firebase desa tokens (refresh token inclòs) a Keystore/Keychain via expo-secure-store
// i renova l'ID token (1 h) automàticament, així l'usuari no ha de tornar a iniciar sessió.
function createAuth() {
  try {
    return initializeAuth(app, {
      // El navegador no té Keystore ni Keychain: hi fa servir el seu emmagatzematge
      persistence: Platform.OS === 'web' ? browserLocalPersistence : getReactNativePersistence(secureAuthStorage),
    });
  } catch (e: any) {
    // Fast refresh: l'auth ja estava inicialitzat
    if (e?.code === 'auth/already-initialized') {
      return getAuth(app);
    }
    throw e;
  }
}
const auth = createAuth();
const provider = new GoogleAuthProvider();

export { 
  app, 
  auth,
  provider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithCredential,
  signOut,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged,
  GoogleAuthProvider,
  OAuthProvider,
  updatePassword,
  updateEmail,
  reauthenticateWithCredential,
  linkWithCredential,
  EmailAuthProvider,
  verifyBeforeUpdateEmail,
  fetchSignInMethodsForEmail,
  type FirebaseUser
};
