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
apiKey: "AIzaSyC8r0lbfWc6VNkVWOKGVUfA_q3HhahgT6Y",
  authDomain: "dompet-keluarga-a98ea.firebaseapp.com",
  projectId: "dompet-keluarga-a98ea",
  storageBucket: "dompet-keluarga-a98ea.firebasestorage.app",
  messagingSenderId: "425358413770",
  appId: "1:425358413770:web:52730d8efd26d99a628933",
  measurementId: "G-PXHBVEXXLC",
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
