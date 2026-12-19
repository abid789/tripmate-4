import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  type Auth,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
  updateProfile
} from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  getFirestore,
  type Firestore
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

const forceLocal = String(import.meta.env.VITE_FORCE_LOCAL_MODE ?? '').toLowerCase() === 'true';

export const isFirebaseConfigured = Boolean(
  !forceLocal &&
  firebaseConfig.apiKey &&
  firebaseConfig.projectId &&
  firebaseConfig.appId &&
  !String(firebaseConfig.apiKey).includes('your_api_key')
);

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

export function getFirebaseServices(): { app: FirebaseApp; auth: Auth; db: Firestore } | null {
  if (!isFirebaseConfigured) return null;

  if (!appInstance) {
    appInstance = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
    authInstance = getAuth(appInstance);
    try {
      dbInstance = initializeFirestore(appInstance, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager()
        })
      });
    } catch {
      dbInstance = getFirestore(appInstance);
    }
  }

  return { app: appInstance, auth: authInstance!, db: dbInstance! };
}

export async function signInWithEmail(email: string, password: string) {
  const svc = getFirebaseServices();
  if (!svc) throw new Error('Firebase is not configured. Add VITE_FIREBASE_* values in .env.');
  return signInWithEmailAndPassword(svc.auth, email, password);
}

export async function signUpWithEmail(email: string, password: string, displayName: string) {
  const svc = getFirebaseServices();
  if (!svc) throw new Error('Firebase is not configured. Add VITE_FIREBASE_* values in .env.');
  const cred = await createUserWithEmailAndPassword(svc.auth, email, password);
  if (displayName) {
    await updateProfile(cred.user, { displayName });
  }
  return cred;
}

export async function signInWithGoogle() {
  const svc = getFirebaseServices();
  if (!svc) throw new Error('Firebase is not configured. Add VITE_FIREBASE_* values in .env.');
  const provider = new GoogleAuthProvider();
  return signInWithPopup(svc.auth, provider);
}

export async function signOutFirebase() {
  const svc = getFirebaseServices();
  if (!svc) return;
  await fbSignOut(svc.auth);
}
