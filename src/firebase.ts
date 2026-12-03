import { initializeApp, getApps } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfigJson from '../firebase-applet-config.json';
import type {
  StudyMessage,
  StudyNotebook,
  UserProfileData,
} from './types/study';
import {
  buildRetryDelayMs,
  isFirestoreUnavailableError,
  shouldRunConnectionCheck,
} from './utils/firebaseHelpers';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || firebaseConfigJson.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || firebaseConfigJson.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || firebaseConfigJson.projectId,
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || firebaseConfigJson.storageBucket,
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseConfigJson.messagingSenderId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || firebaseConfigJson.appId,
};

const databaseId =
  import.meta.env.VITE_FIREBASE_DATABASE_ID || firebaseConfigJson.firestoreDatabaseId;

export const firebaseApp =
  getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);

function createFirestoreClient() {
  try {
    return initializeFirestore(
      firebaseApp,
      {
        experimentalForceLongPolling: true,
        ignoreUndefinedProperties: true,
      },
      databaseId
    );
  } catch {
    return getFirestore(firebaseApp, databaseId);
  }
}

export const db = createFirestoreClient();
export const auth = getAuth(firebaseApp);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: Array<{
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) ?? [],
    },
    operationType,
    path,
  };
  if (isFirestoreUnavailableError(error)) {
    console.warn('Firestore temporariamente offline:', errInfo.operationType, errInfo.path);
  } else {
    console.error('Firestore Error:', JSON.stringify(errInfo));
  }
  return errInfo;
}

async function testConnection(attempt = 0) {
  if (!shouldRunConnectionCheck(typeof navigator !== 'undefined' ? navigator.onLine : true)) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (isFirestoreUnavailableError(error)) {
      if (attempt < 1 && typeof window !== 'undefined') {
        window.setTimeout(() => {
          void testConnection(attempt + 1);
        }, buildRetryDelayMs(attempt));
      } else {
        console.warn('Firestore operando em modo offline até restabelecer conexão.');
      }
    }
  }
}
void testConnection();

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutUser() {
  return signOut(auth);
}

function sanitizeId(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return clean || `id-${Date.now()}`;
}

function toMillis(val: unknown, fallback: number): number {
  if (typeof val === 'number') return val;
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return fallback;
}

export type LoadUserProfileResult =
  | { status: 'ok'; profile: UserProfileData }
  | { status: 'not_found'; profile: null }
  | { status: 'unavailable'; profile: null };

export async function loadUserProfileWithStatus(
  uid: string
): Promise<LoadUserProfileResult> {
  const path = `users/${uid}`;
  if (!shouldRunConnectionCheck(typeof navigator !== 'undefined' ? navigator.onLine : true)) {
    return { status: 'unavailable', profile: null };
  }
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return { status: 'not_found', profile: null };
    const data = snap.data() as Record<string, unknown>;
    return {
      status: 'ok',
      profile: {
        uid: String(data.uid || uid),
        displayName: String(data.displayName || ''),
        email: String(data.email || ''),
        photoURL: typeof data.photoURL === 'string' ? data.photoURL : undefined,
        genderStyle:
          data.genderStyle === 'masculino' ||
          data.genderStyle === 'feminino' ||
          data.genderStyle === 'neutro'
            ? data.genderStyle
            : 'neutro',
        themePreference: data.themePreference === 'dark' ? 'dark' : 'light',
        onboardingQuizCompleted: Boolean(data.onboardingQuizCompleted),
        studyGoal: typeof data.studyGoal === 'string' ? data.studyGoal : undefined,
        preferredFormat:
          typeof data.preferredFormat === 'string' ? data.preferredFormat : undefined,
        learningPace:
          typeof data.learningPace === 'string' ? data.learningPace : undefined,
        termsAccepted: Boolean(data.termsAccepted),
        termsAcceptedAt:
          typeof data.termsAcceptedAt === 'string' ? data.termsAcceptedAt : undefined,
      },
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
    if (isFirestoreUnavailableError(err)) {
      return { status: 'unavailable', profile: null };
    }
    return { status: 'not_found', profile: null };
  }
}

export async function loadUserProfile(uid: string): Promise<UserProfileData | null> {
  const res = await loadUserProfileWithStatus(uid);
  return res.profile;
}

export async function saveUserProfile(profile: UserProfileData): Promise<void> {
  const uid = sanitizeId(profile.uid);
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  try {
    const existing = await getDoc(ref);
    const baseFields: Record<string, unknown> = {
      uid,
      displayName: (profile.displayName || 'Estudante Eleva').slice(0, 120),
      email: (profile.email || '').slice(0, 200),
      genderStyle: profile.genderStyle,
      themePreference: profile.themePreference,
      onboardingQuizCompleted: Boolean(profile.onboardingQuizCompleted),
      termsAccepted: Boolean(profile.termsAccepted),
      updatedAt: serverTimestamp(),
    };

    if (profile.photoURL) {
      baseFields.photoURL = profile.photoURL.slice(0, 500);
    }
    if (profile.studyGoal) {
      baseFields.studyGoal = profile.studyGoal.slice(0, 120);
    }
    if (profile.preferredFormat) {
      baseFields.preferredFormat = profile.preferredFormat.slice(0, 120);
    }
    if (profile.learningPace) {
      baseFields.learningPace = profile.learningPace.slice(0, 120);
    }
    if (profile.termsAcceptedAt) {
      baseFields.termsAcceptedAt = profile.termsAcceptedAt.slice(0, 64);
    }

    if (!existing.exists()) {
      await setDoc(ref, {
        ...baseFields,
        createdAt: serverTimestamp(),
      });
    } else {
      const updatePayload = { ...baseFields };
      delete updatePayload.uid;
      await updateDoc(ref, updatePayload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function loadUserNotebooksWithStatus(
  uid: string
): Promise<{ status: 'ok' | 'unavailable'; notebooks: StudyNotebook[] }> {
  const nbCollectionPath = `users/${uid}/notebooks`;
  if (!shouldRunConnectionCheck(typeof navigator !== 'undefined' ? navigator.onLine : true)) {
    return { status: 'unavailable', notebooks: [] };
  }
  try {
    const nbQuery = query(
      collection(db, 'users', uid, 'notebooks'),
      where('ownerId', '==', uid)
    );
    const nbSnap = await getDocs(nbQuery);

    const notebooks = await Promise.all(
      nbSnap.docs.map(async (nbDoc) => {
        const nbData = nbDoc.data() as Record<string, unknown>;
        const nbId = String(nbData.id || nbDoc.id);
        const msgQuery = query(
          collection(db, 'users', uid, 'notebooks', nbId, 'messages'),
          where('ownerId', '==', uid)
        );
        const msgSnap = await getDocs(msgQuery);

        const messages: StudyMessage[] = msgSnap.docs
          .map((mDoc) => {
            const d = mDoc.data() as Record<string, unknown>;
            const orderMs = typeof d.orderMs === 'number' ? d.orderMs : Date.now();
            const msg: StudyMessage = {
              id: String(d.id || mDoc.id),
              role: d.role === 'user' ? 'user' : 'assistant',
              content: String(d.content || ''),
              createdAt: orderMs,
            };
            if (typeof d.mode === 'string') {
              msg.mode = d.mode as StudyMessage['mode'];
            }
            if (Array.isArray(d.attachments)) {
              msg.attachments = d.attachments as StudyMessage['attachments'];
            }
            if (Array.isArray(d.videos)) {
              msg.videos = d.videos as StudyMessage['videos'];
            }
            if (Array.isArray(d.images)) {
              msg.images = d.images as StudyMessage['images'];
            }
            if (Array.isArray(d.sources)) {
              msg.sources = d.sources as StudyMessage['sources'];
            }
            if (Array.isArray(d.suggestions)) {
              msg.suggestions = d.suggestions as string[];
            }
            if (Array.isArray(d.quiz)) {
              msg.quiz = d.quiz as StudyMessage['quiz'];
            }
            if (d.quizAnswers && typeof d.quizAnswers === 'object') {
              msg.quizAnswers = d.quizAnswers as Record<string, number>;
            }
            if (Array.isArray(d.flashcards)) {
              msg.flashcards = d.flashcards as StudyMessage['flashcards'];
            }
            if (d.flashcardRatings && typeof d.flashcardRatings === 'object') {
              msg.flashcardRatings = d.flashcardRatings as StudyMessage['flashcardRatings'];
            }
            if (typeof d.isError === 'boolean') {
              msg.isError = d.isError;
            }
            return msg;
          })
          .sort((a, b) => a.createdAt - b.createdAt);

        const createdMs = toMillis(nbData.createdAt, Date.now());
        const updatedMs = toMillis(nbData.updatedAt, createdMs);

        const notebook: StudyNotebook = {
          id: nbId,
          title: String(nbData.title || 'Novo Estudo'),
          subject: String(nbData.subject || 'Estudo Geral'),
          mode: (typeof nbData.mode === 'string'
            ? nbData.mode
            : 'mentor') as StudyNotebook['mode'],
          createdAt: createdMs,
          updatedAt: updatedMs,
          messages,
          notes: String(nbData.notes || ''),
          watchedVideoIds: Array.isArray(nbData.watchedVideoIds)
            ? (nbData.watchedVideoIds as string[])
            : [],
          completedQuizIds: Array.isArray(nbData.completedQuizIds)
            ? (nbData.completedQuizIds as string[])
            : [],
          pinned: Boolean(nbData.pinned),
          focusMinutes:
            typeof nbData.focusMinutes === 'number' && nbData.focusMinutes >= 0
              ? nbData.focusMinutes
              : 0,
        };
        return notebook;
      })
    );

    return {
      status: 'ok',
      notebooks: notebooks.sort((a, b) => b.updatedAt - a.updatedAt),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, nbCollectionPath);
    return {
      status: isFirestoreUnavailableError(err) ? 'unavailable' : 'ok',
      notebooks: [],
    };
  }
}

export async function loadUserNotebooksFromFirestore(
  uid: string
): Promise<StudyNotebook[]> {
  const res = await loadUserNotebooksWithStatus(uid);
  return res.notebooks;
}

export async function saveNotebookToFirestore(
  uid: string,
  notebook: StudyNotebook
): Promise<void> {
  const nbId = sanitizeId(notebook.id);
  const path = `users/${uid}/notebooks/${nbId}`;
  const ref = doc(db, 'users', uid, 'notebooks', nbId);

  try {
    const existing = await getDoc(ref);
    const mutableFields = {
      title: (notebook.title.trim() || 'Novo Estudo').slice(0, 160),
      subject: (notebook.subject.trim() || 'Estudo Geral').slice(0, 80),
      mode: notebook.mode,
      notes: (notebook.notes || '').slice(0, 20000),
      watchedVideoIds: notebook.watchedVideoIds.slice(0, 50).map((s) => String(s).slice(0, 200)),
      completedQuizIds: notebook.completedQuizIds.slice(0, 100).map((s) => String(s).slice(0, 200)),
      pinned: Boolean(notebook.pinned),
      focusMinutes: Math.min(100000, Math.max(0, Math.round(notebook.focusMinutes ?? 0))),
      updatedAt: serverTimestamp(),
    };

    if (!existing.exists()) {
      await setDoc(ref, {
        id: nbId,
        ownerId: uid,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, mutableFields);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

function sanitizeMessageForFirestore(
  uid: string,
  msg: StudyMessage
): {
  msgId: string;
  createPayload: Record<string, unknown>;
  updatePayload: Record<string, unknown>;
} {
  const msgId = sanitizeId(msg.id);
  const safeContent = (msg.content || '').slice(0, 60000);

  const mutable: Record<string, unknown> = {
    content: safeContent,
  };

  if (msg.videos && msg.videos.length > 0) {
    mutable.videos = msg.videos.slice(0, 6);
  }
  if (msg.images && msg.images.length > 0) {
    mutable.images = msg.images.slice(0, 6);
  }
  if (msg.sources && msg.sources.length > 0) {
    mutable.sources = msg.sources.slice(0, 10);
  }
  if (msg.suggestions && msg.suggestions.length > 0) {
    mutable.suggestions = msg.suggestions.slice(0, 5);
  }
  if (msg.quiz && msg.quiz.length > 0) {
    mutable.quiz = msg.quiz.slice(0, 5);
  }
  if (msg.quizAnswers && Object.keys(msg.quizAnswers).length > 0) {
    mutable.quizAnswers = msg.quizAnswers;
  }
  if (msg.flashcards && msg.flashcards.length > 0) {
    mutable.flashcards = msg.flashcards.slice(0, 10);
  }
  if (msg.flashcardRatings && Object.keys(msg.flashcardRatings).length > 0) {
    mutable.flashcardRatings = msg.flashcardRatings;
  }
  if (typeof msg.isError === 'boolean') {
    mutable.isError = msg.isError;
  }

  const createPayload: Record<string, unknown> = {
    id: msgId,
    ownerId: uid,
    role: msg.role,
    orderMs: Math.max(0, Number(msg.createdAt) || Date.now()),
    createdAt: serverTimestamp(),
    ...mutable,
  };

  if (msg.mode) {
    createPayload.mode = msg.mode;
  }

  if (msg.attachments && msg.attachments.length > 0) {
    createPayload.attachments = msg.attachments.slice(0, 20).map((a) => ({
      id: a.id,
      name: a.name,
      mimeType: a.mimeType,
      size: a.size,
      kind: a.kind,
    }));
  }

  return { msgId, createPayload, updatePayload: mutable };
}

export async function saveMessageToFirestore(
  uid: string,
  notebook: StudyNotebook,
  msg: StudyMessage
): Promise<void> {
  const nbId = sanitizeId(notebook.id);
  const { msgId, createPayload, updatePayload } = sanitizeMessageForFirestore(uid, msg);
  const path = `users/${uid}/notebooks/${nbId}/messages/${msgId}`;
  const msgRef = doc(db, 'users', uid, 'notebooks', nbId, 'messages', msgId);

  try {
    // Ensure parent notebook exists first (required by firestore.rules parent gate)
    await saveNotebookToFirestore(uid, notebook);

    const existing = await getDoc(msgRef);
    if (!existing.exists()) {
      await setDoc(msgRef, createPayload);
    } else {
      await updateDoc(msgRef, updatePayload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteNotebookFromFirestore(
  uid: string,
  notebookId: string
): Promise<void> {
  const nbId = sanitizeId(notebookId);
  const path = `users/${uid}/notebooks/${nbId}`;
  try {
    const msgQuery = query(
      collection(db, 'users', uid, 'notebooks', nbId, 'messages'),
      where('ownerId', '==', uid)
    );
    const msgSnap = await getDocs(msgQuery);
    const batch = writeBatch(db);
    for (const d of msgSnap.docs) {
      batch.delete(d.ref);
    }
    await batch.commit();
    await deleteDoc(doc(db, 'users', uid, 'notebooks', nbId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
