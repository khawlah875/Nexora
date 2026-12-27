import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import {
  deleteDeviceSession,
  deleteUserAccountData,
  ensureUserProfile,
  registerDeviceSession,
  updateUserProfileFields,
} from '../lib/firestoreService';
import { describeCurrentDevice } from '../lib/settingsDefaults';
import type { UserProfile } from '../types/platform';

const SESSION_KEY = 'nexora_device_session_id';

function getOrCreateSessionId(): string {
  try {
    const existing = window.localStorage.getItem(SESSION_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) return existing;
    const generated = `sess-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(SESSION_KEY, generated);
    return generated;
  } catch {
    return `sess-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isVerified: boolean;
  hasPasswordProvider: boolean;
  hasGoogleProvider: boolean;
  currentSessionId: string;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<{ isVerified: boolean }>;
  signUpWithEmail: (
    name: string,
    email: string,
    password: string
  ) => Promise<{ needsVerification: boolean; verificationSent: boolean }>;
  resetPassword: (email: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  deleteAccount: (opts: { password?: string }) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthUser: () => Promise<boolean>;
  updateProfileInfo: (updates: { displayName?: string; preferredModel?: string }) => Promise<void>;
  logOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [, setAuthRevision] = useState(0);
  const [currentSessionId] = useState<string>(() => getOrCreateSessionId());

  const syncProfile = useCallback(
    async (firebaseUser: User | null) => {
      if (!firebaseUser || !firebaseUser.emailVerified) {
        setProfile(null);
        return;
      }
      try {
        const synced = await ensureUserProfile({
          uid: firebaseUser.uid,
          displayName:
            firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'NEXORA Creator',
          email: firebaseUser.email || '',
          photoURL: firebaseUser.photoURL ?? undefined,
        });
        setProfile(synced);

        // Register or validate this device's tracked session
        const deviceInfo = describeCurrentDevice();
        const active = await registerDeviceSession(firebaseUser.uid, currentSessionId, deviceInfo);
        if (!active) {
          // Session was remotely revoked — force clean local sign-out
          await signOut(auth);
          setUser(null);
          setProfile(null);
          try {
            window.localStorage.removeItem(SESSION_KEY);
          } catch {
            // ignore
          }
        }
      } catch (error) {
        console.error('Profile sync error:', error);
      }
    },
    [currentSessionId]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      await syncProfile(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, [syncProfile]);

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const cred = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
      if (cred.user.emailVerified) {
        await cred.user.getIdToken(true);
      }
      setUser(cred.user);
      setAuthRevision((v) => v + 1);
      await syncProfile(cred.user);
      return { isVerified: cred.user.emailVerified };
    },
    [syncProfile]
  );

  const signUpWithEmail = useCallback(async (name: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
    if (name.trim()) {
      await updateProfile(cred.user, { displayName: name.trim().slice(0, 120) });
      setAuthRevision((v) => v + 1);
    }

    let verificationSent = false;
    if (!cred.user.emailVerified) {
      try {
        await sendEmailVerification(cred.user);
        verificationSent = true;
      } catch (err) {
        console.error('Verification email error:', err);
      }
    }

    return {
      needsVerification: !cred.user.emailVerified,
      verificationSent,
    };
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim().toLowerCase());
  }, []);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const current = auth.currentUser;
    if (!current || !current.email) {
      throw new Error('You must be signed in with an email/password account to change your password.');
    }
    const hasPwd = current.providerData.some((p) => p.providerId === 'password');
    if (!hasPwd) {
      throw new Error('This account uses Google Sign-In. Manage your password in your Google Account or request a password reset link.');
    }
    const cred = EmailAuthProvider.credential(current.email, currentPassword);
    await reauthenticateWithCredential(current, cred);
    await updatePassword(current, newPassword);
  }, []);

  const deleteAccount = useCallback(async ({ password }: { password?: string }) => {
    const current = auth.currentUser;
    if (!current) {
      throw new Error('Please sign in again before deleting your account.');
    }
    const hasPwd = current.providerData.some((p) => p.providerId === 'password');
    const hasGoogle = current.providerData.some((p) => p.providerId === 'google.com');

    if (hasPwd && current.email) {
      if (!password) {
        throw new Error('Enter your current password to confirm account deletion.');
      }
      const cred = EmailAuthProvider.credential(current.email, password);
      await reauthenticateWithCredential(current, cred);
    } else if (hasGoogle) {
      await reauthenticateWithPopup(current, googleProvider);
    }

    if (current.emailVerified) {
      await deleteUserAccountData(current.uid);
    }

    await deleteUser(current);
    try {
      window.localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
    setUser(null);
    setProfile(null);
    setAuthRevision((v) => v + 1);
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) {
      throw new Error('Please sign in first to resend your verification email.');
    }
    if (!auth.currentUser.emailVerified) {
      await sendEmailVerification(auth.currentUser);
    }
  }, []);

  const refreshAuthUser = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const verified = Boolean(auth.currentUser.emailVerified);
    if (verified) {
      await auth.currentUser.getIdToken(true);
    }
    setUser(auth.currentUser);
    setAuthRevision((v) => v + 1);
    await syncProfile(auth.currentUser);
    return verified;
  }, [syncProfile]);

  const updateProfileInfo = useCallback(
    async (updates: { displayName?: string; preferredModel?: string }) => {
      if (!auth.currentUser) return;
      if (updates.displayName) {
        await updateProfile(auth.currentUser, { displayName: updates.displayName.trim() });
        setAuthRevision((v) => v + 1);
      }
      if (auth.currentUser.emailVerified) {
        await updateUserProfileFields(auth.currentUser.uid, updates);
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                ...(updates.displayName ? { displayName: updates.displayName.trim() } : {}),
                ...(updates.preferredModel ? { preferredModel: updates.preferredModel } : {}),
              }
            : prev
        );
      }
    },
    []
  );

  const logOut = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    const verified = Boolean(auth.currentUser?.emailVerified);
    if (uid && verified) {
      try {
        await deleteDeviceSession(uid, currentSessionId);
      } catch {
        // Proceed with sign-out even if session cleanup fails
      }
    }
    await signOut(auth);
    setUser(null);
    setProfile(null);
    setAuthRevision((v) => v + 1);
  }, [currentSessionId]);

  const hasPasswordProvider = Boolean(
    user?.providerData.some((p) => p.providerId === 'password')
  );
  const hasGoogleProvider = Boolean(
    user?.providerData.some((p) => p.providerId === 'google.com')
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        isVerified: Boolean(user?.emailVerified),
        hasPasswordProvider,
        hasGoogleProvider,
        currentSessionId,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        resetPassword,
        changePassword,
        deleteAccount,
        resendVerificationEmail,
        refreshAuthUser,
        updateProfileInfo,
        logOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
