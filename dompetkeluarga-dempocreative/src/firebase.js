import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';

// 1. Anda bisa mengisi konfigurasi Firebase langsung di sini ATAU lewat file .env
//    ATAU langsung tempel di layar Setup saat pertama kali membuka aplikasi!
const DEFAULT_CONFIG = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

const STORAGE_KEY = 'dk_dempocreative_firebase_cfg';

export function getSavedFirebaseConfig() {
  if (DEFAULT_CONFIG.apiKey && DEFAULT_CONFIG.projectId) {
    return DEFAULT_CONFIG;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.apiKey && parsed.projectId) return parsed;
  } catch {
    return null;
  }
  return null;
}

export function saveFirebaseConfig(cfg) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
}

export function clearFirebaseConfig() {
  localStorage.removeItem(STORAGE_KEY);
}

let cachedServices = null;

export function getFirebaseServices() {
  if (cachedServices) return cachedServices;
  const config = getSavedFirebaseConfig();
  if (!config) return null;

  try {
    const app = getApps().length ? getApps()[0] : initializeApp(config);
    const auth = getAuth(app);
    const googleProvider = new GoogleAuthProvider();
    let db;
    try {
      db = initializeFirestore(app, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      });
    } catch {
      db = getFirestore(app);
    }
    cachedServices = { app, auth, db, googleProvider };
    return cachedServices;
  } catch (err) {
    console.error('Firebase init error:', err);
    return null;
  }
}
