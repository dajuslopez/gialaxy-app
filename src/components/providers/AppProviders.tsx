'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { collection, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import type { AllowlistRole, HouseholdConfigDoc, LearnerDoc, Locale } from '@/domain/schemas';
import { getClientAuth, getClientDb, isPersistenceDegraded } from '@/lib/firebase-client';
import { replayDegradedAttempts } from '@/lib/offline-store';

export interface LearnerProfileWithId extends LearnerDoc {
  id: string;
}

interface CachedSession {
  uid: string;
  role: AllowlistRole;
  email: string;
  linkedLearnerId: string | null;
}

interface AppContextValue {
  user: User | null;
  authLoading: boolean;
  sessionRole: AllowlistRole | null;
  sessionEmail: string | null;
  sessionError: string | null;
  blockedOutsider: boolean;
  learners: LearnerProfileWithId[];
  activeLearnerId: string | null;
  activeLearner: LearnerProfileWithId | null;
  setActiveLearnerId: (learnerId: string) => void;
  locale: Locale;
  setLocale: (next: Locale) => Promise<void>;
  householdConfig: HouseholdConfigDoc | null;
  householdConfigLoaded: boolean;
  hasParentPin: boolean;
  isParentUnlocked: boolean;
  unlockParentArea: () => void;
  switchToKidMode: () => void;
  isOnline: boolean;
  persistenceDegraded: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmulatorTestAccount: (email: string, displayName?: string) => Promise<void>;
  signOut: () => Promise<void>;
  getIdToken: (forceRefresh?: boolean) => Promise<string>;
}

const AppContext = createContext<AppContextValue | null>(null);

const SESSION_CACHE_KEY = 'gialaxy:sessionCache:v1';
const PIN_CONFIG_CACHE_KEY = 'gialaxy:pinConfigCache:v1';
const ACTIVE_LEARNER_KEY = 'gialaxy:activeLearnerId:v1';
const LOCALE_CACHE_KEY = 'gialaxy:locale:v1';
const PARENT_UNLOCKED_KEY = 'gialaxy:parentUnlocked';
const KID_MODE_SESSION_KEY = 'gialaxy:kidMode';

function readCachedPinConfig(): HouseholdConfigDoc | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PIN_CONFIG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<HouseholdConfigDoc>;
    if (typeof parsed.pinHash === 'string' && typeof parsed.pinSalt === 'string') {
      return {
        pinHash: parsed.pinHash,
        pinSalt: parsed.pinSalt,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeCachedPinConfig(config: HouseholdConfigDoc | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!config) {
      window.localStorage.removeItem(PIN_CONFIG_CACHE_KEY);
    } else {
      window.localStorage.setItem(PIN_CONFIG_CACHE_KEY, JSON.stringify(config));
    }
  } catch {
    // Ignore storage errors
  }
}

function readCachedSession(uid: string): CachedSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedSession>;
    if (
      parsed.uid === uid &&
      (parsed.role === 'PARENT_ADMIN' || parsed.role === 'LEARNER') &&
      typeof parsed.email === 'string'
    ) {
      return {
        uid: parsed.uid,
        role: parsed.role,
        email: parsed.email,
        linkedLearnerId: typeof parsed.linkedLearnerId === 'string' ? parsed.linkedLearnerId : null,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeCachedSession(session: CachedSession | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      window.localStorage.removeItem(SESSION_CACHE_KEY);
    } else {
      window.localStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage errors
  }
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [sessionRole, setSessionRole] = useState<AllowlistRole | null>(null);
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [linkedLearnerId, setLinkedLearnerId] = useState<string | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [blockedOutsider, setBlockedOutsider] = useState(false);

  const [learners, setLearners] = useState<LearnerProfileWithId[]>([]);
  const [activeLearnerId, setActiveLearnerIdState] = useState<string | null>(null);
  const [locale, setLocaleState] = useState<Locale>('en');
  const [householdConfig, setHouseholdConfig] = useState<HouseholdConfigDoc | null>(() =>
    readCachedPinConfig(),
  );
  const [householdConfigLoaded, setHouseholdConfigLoaded] = useState<boolean>(() =>
    Boolean(readCachedPinConfig()),
  );
  const [isParentUnlocked, setIsParentUnlocked] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [degraded, setDegraded] = useState(false);

  // Register zero-dependency runtime cache-on-visit Service Worker
  useEffect(() => {
    if (typeof window === 'undefined') return;
    setIsOnline(window.navigator.onLine);

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    if ('serviceWorker' in window.navigator) {
      window.navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
        // Ignore registration errors in unsupported environments
      });
    }

    try {
      const savedLocale = window.localStorage.getItem(LOCALE_CACHE_KEY);
      if (savedLocale === 'en' || savedLocale === 'fil') {
        setLocaleState(savedLocale);
      }
      const savedUnlocked = window.sessionStorage.getItem(PARENT_UNLOCKED_KEY) === 'true';
      setIsParentUnlocked(savedUnlocked);
    } catch {
      // Ignore restricted storage errors
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Firebase Auth listener + /api/auth/session verification (with offline cached-session fallback)
  useEffect(() => {
    const auth = getClientAuth();
    getClientDb();
    setDegraded(isPersistenceDegraded());

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (!nextUser) {
        setUser(null);
        setSessionRole(null);
        setSessionEmail(null);
        setLinkedLearnerId(null);
        setLearners([]);
        setHouseholdConfig(null);
        setAuthLoading(false);
        return;
      }

      setUser(nextUser);
      setSessionError(null);
      setBlockedOutsider(false);

      // If browser is offline on page refresh, restore verified cached session for this exact UID
      if (typeof window !== 'undefined' && !window.navigator.onLine) {
        const cached = readCachedSession(nextUser.uid);
        if (cached) {
          setSessionRole(cached.role);
          setSessionEmail(cached.email);
          setLinkedLearnerId(cached.linkedLearnerId);
          setAuthLoading(false);
          return;
        }
      }

      try {
        const idToken = await nextUser.getIdToken();
        const res = await fetch('/api/auth/session', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${idToken}`,
          },
        });

        if (!res.ok) {
          const payload = (await res.json().catch(() => ({}))) as {
            code?: string;
            error?: string;
          };
          writeCachedSession(null);
          if (res.status === 403) {
            setBlockedOutsider(true);
            setSessionError(
              payload.error ??
                'This is a private family study app. Your account is not on the allowlist.',
            );
            await firebaseSignOut(auth).catch(() => {});
          } else {
            setSessionError(payload.error ?? 'Could not verify household session.');
            if (res.status === 401) {
              await firebaseSignOut(auth).catch(() => {});
            }
          }
          setSessionRole(null);
          setAuthLoading(false);
          return;
        }

        const data = (await res.json()) as {
          role: AllowlistRole;
          email: string;
          linkedLearnerId: string | null;
        };

        setSessionRole(data.role);
        setSessionEmail(data.email);
        setLinkedLearnerId(data.linkedLearnerId);
        writeCachedSession({
          uid: nextUser.uid,
          role: data.role,
          email: data.email,
          linkedLearnerId: data.linkedLearnerId,
        });

        // Fresh PARENT_ADMIN sign-in lands on /parent unless explicitly in Kid Mode
        if (data.role === 'PARENT_ADMIN' && typeof window !== 'undefined') {
          const inKidMode = window.sessionStorage.getItem(KID_MODE_SESSION_KEY) === 'true';
          if (!inKidMode) {
            window.sessionStorage.setItem(PARENT_UNLOCKED_KEY, 'true');
            setIsParentUnlocked(true);
          }
        }
      } catch {
        // Network error while offline: fall back to verified cached session if UID matches
        const cached = readCachedSession(nextUser.uid);
        if (cached) {
          setSessionRole(cached.role);
          setSessionEmail(cached.email);
          setLinkedLearnerId(cached.linkedLearnerId);
        } else {
          setSessionError('Unable to reach Gialaxy right now. Please reconnect and try again.');
        }
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  // Subscribe to householdConfig/default (PARENT_ADMIN offline PIN cache) and learners
  useEffect(() => {
    if (!user || !sessionRole) return;
    const db = getClientDb();
    const unsubs: Array<() => void> = [];

    if (sessionRole === 'PARENT_ADMIN') {
      const configUnsub = onSnapshot(
        doc(db, 'householdConfig', 'default'),
        (snap) => {
          if (snap.exists()) {
            const cfg = snap.data() as HouseholdConfigDoc;
            setHouseholdConfig(cfg);
            writeCachedPinConfig(cfg);
          } else if (typeof window === 'undefined' || window.navigator.onLine) {
            setHouseholdConfig(null);
            writeCachedPinConfig(null);
          }
          setHouseholdConfigLoaded(true);
        },
        () => {
          // Offline without cached snapshot: retain cached PIN config if present
          const cached = readCachedPinConfig();
          if (cached) {
            setHouseholdConfig(cached);
          }
          setHouseholdConfigLoaded(true);
        },
      );
      unsubs.push(configUnsub);

      const learnersUnsub = onSnapshot(
        query(collection(db, 'learners'), where('active', '==', true)),
        (snap) => {
          const list: LearnerProfileWithId[] = snap.docs
            .map((d) => ({
              id: d.id,
              ...(d.data() as LearnerDoc),
            }))
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
          setLearners(list);
          setActiveLearnerIdState((prev) => {
            if (prev && list.some((l) => l.id === prev)) return prev;
            const stored =
              typeof window !== 'undefined' ? window.localStorage.getItem(ACTIVE_LEARNER_KEY) : null;
            if (stored && list.some((l) => l.id === stored)) return stored;
            return list[0]?.id ?? null;
          });
        },
        () => {
          // Ignore offline snapshot errors
        },
      );
      unsubs.push(learnersUnsub);
    } else if (sessionRole === 'LEARNER' && linkedLearnerId) {
      const ownUnsub = onSnapshot(
        doc(db, 'learners', linkedLearnerId),
        (snap) => {
          if (snap.exists()) {
            const profile: LearnerProfileWithId = {
              id: snap.id,
              ...(snap.data() as LearnerDoc),
            };
            setLearners([profile]);
            setActiveLearnerIdState(profile.id);
            if (profile.preferredLocale === 'en' || profile.preferredLocale === 'fil') {
              setLocaleState(profile.preferredLocale);
            }
          }
        },
        () => {},
      );
      unsubs.push(ownUnsub);
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [user, sessionRole, linkedLearnerId]);

  // Replay degraded offline attempts when returning online
  useEffect(() => {
    if (!isOnline || !degraded || !activeLearnerId) return;
    const db = getClientDb();
    void replayDegradedAttempts(db, activeLearnerId);
  }, [isOnline, degraded, activeLearnerId]);

  // Role routing guards: LEARNER redirected out of /parent/*; fresh PARENT_ADMIN redirected to /parent from /
  useEffect(() => {
    if (authLoading || !sessionRole) return;
    if (sessionRole === 'LEARNER' && pathname.startsWith('/parent')) {
      router.replace('/');
      return;
    }
    if (sessionRole === 'PARENT_ADMIN' && pathname === '/') {
      const inKidMode =
        typeof window !== 'undefined' &&
        window.sessionStorage.getItem(KID_MODE_SESSION_KEY) === 'true';
      if (!inKidMode && isParentUnlocked) {
        router.replace('/parent');
      }
    }
  }, [authLoading, sessionRole, pathname, router, isParentUnlocked]);

  const activeLearner = useMemo(
    () => learners.find((l) => l.id === activeLearnerId) ?? null,
    [learners, activeLearnerId],
  );

  // Sync locale when switching child profile on shared tablet
  useEffect(() => {
    if (activeLearner?.preferredLocale) {
      setLocaleState(activeLearner.preferredLocale);
      try {
        window.localStorage.setItem(LOCALE_CACHE_KEY, activeLearner.preferredLocale);
      } catch {
        // Ignore storage errors
      }
    }
  }, [activeLearner?.id, activeLearner?.preferredLocale]);

  const setActiveLearnerId = useCallback((learnerId: string) => {
    setActiveLearnerIdState(learnerId);
    try {
      window.localStorage.setItem(ACTIVE_LEARNER_KEY, learnerId);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setLocale = useCallback(
    async (next: Locale) => {
      setLocaleState(next);
      try {
        window.localStorage.setItem(LOCALE_CACHE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      if (activeLearnerId && user) {
        try {
          const db = getClientDb();
          await updateDoc(doc(db, 'learners', activeLearnerId), { preferredLocale: next });
        } catch {
          // Offline persistence will sync or continue seamlessly locally
        }
      }
    },
    [activeLearnerId, user],
  );

  const unlockParentArea = useCallback(() => {
    setIsParentUnlocked(true);
    try {
      window.sessionStorage.setItem(PARENT_UNLOCKED_KEY, 'true');
      window.sessionStorage.removeItem(KID_MODE_SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const switchToKidMode = useCallback(() => {
    setIsParentUnlocked(false);
    try {
      window.sessionStorage.removeItem(PARENT_UNLOCKED_KEY);
      window.sessionStorage.setItem(KID_MODE_SESSION_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
    router.push('/');
  }, [router]);

  const signInWithGoogle = useCallback(async () => {
    setSessionError(null);
    setBlockedOutsider(false);
    const auth = getClientAuth();
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    await signInWithPopup(auth, provider);
  }, []);

  const signInWithEmulatorTestAccount = useCallback(async (email: string, displayName?: string) => {
    if (process.env.NEXT_PUBLIC_GIALAXY_E2E_AUTH !== 'true') {
      throw new Error('Emulator E2E auth helper is disabled');
    }
    setSessionError(null);
    setBlockedOutsider(false);
    const auth = getClientAuth();
    const normalized = email.trim().toLowerCase();
    // Firebase Auth Emulator accepts JSON-encoded Google ID token payloads via GoogleAuthProvider.credential
    const mockGoogleIdToken = JSON.stringify({
      sub: `e2e-${normalized}`,
      email: normalized,
      email_verified: true,
      name: displayName || normalized.split('@')[0] || 'Family Member',
    });
    const credential = GoogleAuthProvider.credential(mockGoogleIdToken);
    await signInWithCredential(auth, credential);
  }, []);

  const signOut = useCallback(async () => {
    const auth = getClientAuth();
    writeCachedSession(null);
    writeCachedPinConfig(null);
    setHouseholdConfig(null);
    setHouseholdConfigLoaded(false);
    setIsParentUnlocked(false);
    try {
      window.sessionStorage.removeItem(PARENT_UNLOCKED_KEY);
      window.sessionStorage.removeItem(KID_MODE_SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
    await firebaseSignOut(auth);
    router.push('/');
  }, [router]);

  const getIdToken = useCallback(
    async (forceRefresh = false) => {
      if (!user) throw new Error('Not signed in');
      return user.getIdToken(forceRefresh);
    },
    [user],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      user,
      authLoading,
      sessionRole,
      sessionEmail,
      sessionError,
      blockedOutsider,
      learners,
      activeLearnerId,
      activeLearner,
      setActiveLearnerId,
      locale,
      setLocale,
      householdConfig,
      householdConfigLoaded,
      hasParentPin: Boolean(householdConfig?.pinHash && householdConfig?.pinSalt),
      isParentUnlocked,
      unlockParentArea,
      switchToKidMode,
      isOnline,
      persistenceDegraded: degraded,
      signInWithGoogle,
      signInWithEmulatorTestAccount,
      signOut,
      getIdToken,
    }),
    [
      user,
      authLoading,
      sessionRole,
      sessionEmail,
      sessionError,
      blockedOutsider,
      learners,
      activeLearnerId,
      activeLearner,
      setActiveLearnerId,
      locale,
      setLocale,
      householdConfig,
      householdConfigLoaded,
      isParentUnlocked,
      unlockParentArea,
      switchToKidMode,
      isOnline,
      degraded,
      signInWithGoogle,
      signInWithEmulatorTestAccount,
      signOut,
      getIdToken,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside <AppProviders>');
  }
  return ctx;
}
