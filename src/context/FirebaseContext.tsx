import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc, Timestamp, updateDoc } from 'firebase/firestore';
import {
  auth,
  db,
  generateVeloId,
  googleProvider,
  handleFirestoreError,
  hashEmailSha256,
  OperationType,
  sanitizeHandle,
  sanitizeVeloId,
} from '../lib/firebase';
import {
  ADMIN_EMAIL,
  DEFAULT_QUICK_REPLIES,
  UserPrivate,
  UserPublic,
  VALIDATION_LIMITS,
} from '../types/chat';

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  userPublic: UserPublic | null;
  userPrivate: UserPrivate | null;
  isAdmin: boolean;
  isFirstTimeSetup: boolean;
  dismissFirstTimeSetup: () => void;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  updateProfileInfo: (updates: {
    displayName: string;
    handle: string;
    veloId: string;
    bio: string;
    isDiscoverable: boolean;
  }) => Promise<void>;
  updateQuickReplies: (quickReplies: string[]) => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userPublic, setUserPublic] = useState<UserPublic | null>(null);
  const [userPrivate, setUserPrivate] = useState<UserPrivate | null>(null);
  const [isFirstTimeSetup, setIsFirstTimeSetup] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthError(null);
      if (!firebaseUser) {
        setUserPublic(null);
        setUserPrivate(null);
        setIsFirstTimeSetup(false);
        setAuthReady(true);
        return;
      }

      try {
        const publicRef = doc(db, 'users_public', firebaseUser.uid);
        const privateRef = doc(db, 'users_private', firebaseUser.uid);

        const [pubSnap, privSnap] = await Promise.all([
          getDoc(publicRef),
          getDoc(privateRef),
        ]);

        const safeName =
          (firebaseUser.displayName || 'ChitChat User')
            .trim()
            .slice(0, VALIDATION_LIMITS.DISPLAY_NAME_MAX) || 'ChitChat User';
        const safePhoto = (firebaseUser.photoURL || '').slice(0, VALIDATION_LIMITS.PHOTO_URL_MAX);
        const safeEmail = (firebaseUser.email || '').trim().slice(0, VALIDATION_LIMITS.EMAIL_MAX);
        const defaultHandle = sanitizeHandle(safeName, firebaseUser.uid);
        const defaultVeloId = generateVeloId(firebaseUser.uid);

        let activeVeloId = defaultVeloId;
        let activeHandle = defaultHandle;
        let activeDisplayName = safeName;
        let activePhoto = safePhoto;
        let activeDiscoverable = true;

        if (!pubSnap.exists()) {
          setIsFirstTimeSetup(true);
          await setDoc(publicRef, {
            uid: firebaseUser.uid,
            veloId: defaultVeloId,
            displayName: safeName,
            handle: defaultHandle,
            photoURL: safePhoto,
            bio: 'Snaps, quick chats & 24h stories on ChitChat Go',
            isDiscoverable: true,
            isOnline: true,
            lastSeenAt: serverTimestamp(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const existingPub = pubSnap.data() as UserPublic;
          activeVeloId = existingPub.veloId || defaultVeloId;
          activeHandle = existingPub.handle || defaultHandle;
          activeDisplayName = existingPub.displayName || safeName;
          activePhoto = existingPub.photoURL || safePhoto;
          activeDiscoverable = existingPub.isDiscoverable ?? true;

          await updateDoc(publicRef, {
            ...(existingPub.veloId ? {} : { veloId: activeVeloId }),
            isOnline: true,
            lastSeenAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        if (!privSnap.exists()) {
          await setDoc(privateRef, {
            uid: firebaseUser.uid,
            email: safeEmail,
            veloId: activeVeloId,
            handle: activeHandle,
            quickReplies: DEFAULT_QUICK_REPLIES,
            seededStarter: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const existingPriv = privSnap.data() as UserPrivate;
          if (!existingPriv.veloId || !existingPriv.handle || existingPriv.email !== safeEmail) {
            await updateDoc(privateRef, {
              email: safeEmail,
              veloId: activeVeloId,
              handle: activeHandle,
              updatedAt: serverTimestamp(),
            });
          }
        }

        // Sync privacy-preserving Gmail lookup index (hashed email key, no raw email stored)
        if (safeEmail) {
          const emailHash = await hashEmailSha256(safeEmail);
          const dirRef = doc(db, 'email_directory', emailHash);
          const dirSnap = await getDoc(dirRef);
          if (!dirSnap.exists()) {
            await setDoc(dirRef, {
              emailHash,
              uid: firebaseUser.uid,
              veloId: activeVeloId,
              displayName: activeDisplayName,
              handle: activeHandle,
              photoURL: activePhoto,
              isDiscoverable: activeDiscoverable,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        }
      } catch (err) {
        console.error('Error initializing user profile:', err);
        setAuthError(err instanceof Error ? err.message : 'Unable to load profile');
      } finally {
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    const uid = user?.uid;
    if (!authReady || !uid) return;

    const pubPath = `users_public/${uid}`;
    const privPath = `users_private/${uid}`;

    const unsubPublic = onSnapshot(
      doc(db, 'users_public', uid),
      (snap) => {
        if (snap.exists()) {
          setUserPublic(snap.data() as UserPublic);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, pubPath)
    );

    const unsubPrivate = onSnapshot(
      doc(db, 'users_private', uid),
      (snap) => {
        if (snap.exists()) {
          setUserPrivate(snap.data() as UserPrivate);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, privPath)
    );

    return () => {
      unsubPublic();
      unsubPrivate();
    };
  }, [authReady, user?.uid]);

  const signInWithGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed';
      setAuthError(msg);
      throw err;
    }
  };

  const signOutUser = async () => {
    const uid = user?.uid;
    if (uid) {
      try {
        await updateDoc(doc(db, 'users_public', uid), {
          isOnline: false,
          lastSeenAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Proceed with sign-out even if presence update fails
      }
    }
    await signOut(auth);
  };

  const updateProfileInfo = async (updates: {
    displayName: string;
    handle: string;
    veloId: string;
    bio: string;
    isDiscoverable: boolean;
  }) => {
    const uid = user?.uid;
    if (!uid) return;
    const path = `users_public/${uid}`;
    const cleanName =
      updates.displayName.trim().slice(0, VALIDATION_LIMITS.DISPLAY_NAME_MAX) || 'ChitChat User';
    const cleanHandle = sanitizeHandle(updates.handle, uid);
    const cleanVeloId = sanitizeVeloId(updates.veloId, uid);
    const cleanBio = updates.bio.trim().slice(0, VALIDATION_LIMITS.BIO_MAX);

    try {
      await updateDoc(doc(db, 'users_public', uid), {
        veloId: cleanVeloId,
        displayName: cleanName,
        handle: cleanHandle,
        bio: cleanBio,
        isDiscoverable: updates.isDiscoverable,
        updatedAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'users_private', uid), {
        veloId: cleanVeloId,
        handle: cleanHandle,
        updatedAt: serverTimestamp(),
      });

      const email = (user.email || '').trim();
      if (email) {
        const emailHash = await hashEmailSha256(email);
        const dirRef = doc(db, 'email_directory', emailHash);
        const dirSnap = await getDoc(dirRef);
        if (dirSnap.exists()) {
          await updateDoc(dirRef, {
            veloId: cleanVeloId,
            displayName: cleanName,
            handle: cleanHandle,
            photoURL: (userPublic?.photoURL || user.photoURL || '').slice(
              0,
              VALIDATION_LIMITS.PHOTO_URL_MAX
            ),
            isDiscoverable: updates.isDiscoverable,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(dirRef, {
            emailHash,
            uid,
            veloId: cleanVeloId,
            displayName: cleanName,
            handle: cleanHandle,
            photoURL: (userPublic?.photoURL || user.photoURL || '').slice(
              0,
              VALIDATION_LIMITS.PHOTO_URL_MAX
            ),
            isDiscoverable: updates.isDiscoverable,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      setIsFirstTimeSetup(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const updateQuickReplies = async (quickReplies: string[]) => {
    const uid = user?.uid;
    if (!uid) return;
    const path = `users_private/${uid}`;
    const cleanReplies = quickReplies
      .map((item) => item.trim().slice(0, VALIDATION_LIMITS.QUICK_REPLY_MAX_LEN))
      .filter((item) => item.length > 0)
      .slice(0, VALIDATION_LIMITS.QUICK_REPLIES_MAX_ITEMS);

    try {
      await updateDoc(doc(db, 'users_private', uid), {
        quickReplies: cleanReplies,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const isAdmin = Boolean(user?.email === ADMIN_EMAIL && user?.emailVerified);

  const value: FirebaseContextValue = {
    user,
    authReady,
    userPublic: userPublic
      ? {
          ...userPublic,
          lastSeenAt: userPublic.lastSeenAt || Timestamp.now(),
        }
      : null,
    userPrivate,
    isAdmin,
    isFirstTimeSetup,
    dismissFirstTimeSetup: () => setIsFirstTimeSetup(false),
    authError,
    signInWithGoogle,
    signOutUser,
    updateProfileInfo,
    updateQuickReplies,
  };

  return <FirebaseContext.Provider value={value}>{children}</FirebaseContext.Provider>;
}

export function useFirebase() {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used inside FirebaseProvider');
  }
  return ctx;
}
