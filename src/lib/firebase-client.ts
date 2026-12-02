'use client';

import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import { connectStorageEmulator, getStorage, type FirebaseStorage } from 'firebase/storage';

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;
let cachedStorage: FirebaseStorage | null = null;
let emulatorsConnected = false;
let persistenceDegraded = false;

export function isUsingEmulators(): boolean {
  return process.env.NEXT_PUBLIC_USE_EMULATORS === 'true';
}

export function isPersistenceDegraded(): boolean {
  return persistenceDegraded;
}

function getFirebaseWebConfig() {
  const useEmulators = isUsingEmulators();
  return {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || (useEmulators ? 'demo-api-key' : ''),
    authDomain:
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ||
      (useEmulators ? 'demo-gialaxy.firebaseapp.com' : ''),
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || (useEmulators ? 'demo-gialaxy' : ''),
    storageBucket:
      process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
      (useEmulators ? 'demo-gialaxy.appspot.com' : ''),
    messagingSenderId:
      process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || (useEmulators ? '000000000000' : ''),
    appId:
      process.env.NEXT_PUBLIC_FIREBASE_APP_ID ||
      (useEmulators ? '1:000000000000:web:0000000000000000000000' : ''),
  };
}

export function getClientApp(): FirebaseApp {
  if (cachedApp) return cachedApp;
  cachedApp = getApps().length > 0 ? getApp() : initializeApp(getFirebaseWebConfig());
  return cachedApp;
}

function ensureEmulatorsConnected(auth: Auth, db: Firestore, storage: FirebaseStorage) {
  if (!isUsingEmulators() || emulatorsConnected) return;
  emulatorsConnected = true;

  try {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  } catch {
    // Already connected during hot reload
  }
  try {
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  } catch {
    // Already connected during hot reload
  }
  try {
    connectStorageEmulator(storage, '127.0.0.1', 9199);
  } catch {
    // Already connected during hot reload
  }
}

export function getClientDb(): Firestore {
  if (cachedDb) return cachedDb;
  const app = getClientApp();

  try {
    cachedDb = initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    try {
      cachedDb = initializeFirestore(app, {
        localCache: memoryLocalCache(),
      });
      persistenceDegraded = true;
    } catch {
      cachedDb = getFirestore(app);
    }
  }

  if (isUsingEmulators() && !emulatorsConnected) {
    const auth = getAuth(app);
    const storage = getStorage(app);
    cachedAuth = auth;
    cachedStorage = storage;
    ensureEmulatorsConnected(auth, cachedDb, storage);
  }

  return cachedDb;
}

export function getClientAuth(): Auth {
  if (cachedAuth) return cachedAuth;
  const app = getClientApp();
  cachedAuth = getAuth(app);
  if (isUsingEmulators() && !emulatorsConnected) {
    const db = getClientDb();
    const storage = getStorage(app);
    cachedStorage = storage;
    ensureEmulatorsConnected(cachedAuth, db, storage);
  }
  return cachedAuth;
}

export function getClientStorage(): FirebaseStorage {
  if (cachedStorage) return cachedStorage;
  const app = getClientApp();
  cachedStorage = getStorage(app);
  if (isUsingEmulators() && !emulatorsConnected) {
    const auth = getAuth(app);
    const db = getClientDb();
    cachedAuth = auth;
    ensureEmulatorsConnected(auth, db, cachedStorage);
  }
  return cachedStorage;
}
