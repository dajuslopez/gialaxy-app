import { getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getStorage, type Storage } from 'firebase-admin/storage';

let adminApp: App | null = null;
let adminAuth: Auth | null = null;
let adminDb: Firestore | null = null;
let adminStorage: Storage | null = null;

function resolveStorageBucket(projectId: string): string {
  if (process.env.GCS_BUCKET_NAME?.trim()) {
    return process.env.GCS_BUCKET_NAME.trim();
  }
  if (process.env.FIREBASE_CONFIG) {
    try {
      const parsed = JSON.parse(process.env.FIREBASE_CONFIG) as { storageBucket?: string };
      if (parsed.storageBucket) return parsed.storageBucket;
    } catch {
      // Ignore malformed FIREBASE_CONFIG
    }
  }
  if (process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim()) {
    return process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET.trim();
  }
  return `${projectId}.appspot.com`;
}

function resolveProjectId(): string {
  if (process.env.GCLOUD_PROJECT?.trim()) return process.env.GCLOUD_PROJECT.trim();
  if (process.env.GOOGLE_CLOUD_PROJECT?.trim()) return process.env.GOOGLE_CLOUD_PROJECT.trim();
  if (process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim()) {
    return process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID.trim();
  }
  return 'demo-gialaxy';
}

/**
 * Lazily initializes the Firebase Admin SDK using Application Default Credentials (ADC)
 * or Firebase Emulator environment variables. Never loads static service-account JSON keys.
 */
export function getAdminApp(): App {
  if (adminApp) return adminApp;
  if (getApps().length > 0) {
    adminApp = getApp();
    return adminApp;
  }

  const projectId = resolveProjectId();
  const storageBucket = resolveStorageBucket(projectId);
  adminApp = initializeApp({
    projectId,
    storageBucket,
  });
  return adminApp;
}

export function getAdminAuth(): Auth {
  if (!adminAuth) {
    adminAuth = getAuth(getAdminApp());
  }
  return adminAuth;
}

export function getAdminDb(): Firestore {
  if (!adminDb) {
    adminDb = getFirestore(getAdminApp());
  }
  return adminDb;
}

export function getAdminBucket() {
  if (!adminStorage) {
    adminStorage = getStorage(getAdminApp());
  }
  const projectId = resolveProjectId();
  return adminStorage.bucket(resolveStorageBucket(projectId));
}
