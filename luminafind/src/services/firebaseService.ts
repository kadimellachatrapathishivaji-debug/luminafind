import { initializeApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  browserPopupRedirectResolver,
  signOut,
  onAuthStateChanged,
  Auth,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  Firestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  getDocs,
  updateDoc,
  collection,
  query,
  where,
  limit,
  onSnapshot,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import appletConfig from '../../firebase-applet-config.json';
import {
  ChannelCategoryId,
  CommunityChannelMessage,
  FirestoreErrorInfo,
  ItemMatch,
  ItemReport,
  ItemStatus,
  OperationType,
  UserNotification,
  UserProfile,
  VerificationRecord,
} from '../types';
import {
  LEGACY_FAKE_SEED_IDS,
  SEED_ITEMS,
  SEED_MATCHES,
} from '../utils/seedData';

interface ResolvedFirebaseConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId: string;
  storageBucket?: string;
  messagingSenderId?: string;
}

function resolveFirebaseConfig(): ResolvedFirebaseConfig | null {
  const envApiKey = import.meta.env.VITE_FIREBASE_API_KEY;
  const envProjectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
  const envAppId = import.meta.env.VITE_FIREBASE_APP_ID;
  const envAuthDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN;
  const envDatabaseId = import.meta.env.VITE_FIREBASE_DATABASE_ID;

  if (envApiKey && envProjectId && envAppId) {
    return {
      apiKey: envApiKey,
      projectId: envProjectId,
      appId: envAppId,
      authDomain: envAuthDomain || `${envProjectId}.firebaseapp.com`,
      firestoreDatabaseId: envDatabaseId || '(default)',
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    };
  }

  if (
    appletConfig &&
    appletConfig.apiKey &&
    appletConfig.projectId &&
    appletConfig.projectId !== 'remixed-project-id'
  ) {
    return {
      apiKey: appletConfig.apiKey,
      projectId: appletConfig.projectId,
      appId: appletConfig.appId,
      authDomain: appletConfig.authDomain,
      firestoreDatabaseId: appletConfig.firestoreDatabaseId,
      storageBucket: appletConfig.storageBucket,
      messagingSenderId: appletConfig.messagingSenderId,
    };
  }

  return null;
}

/**
 * Prevents @firebase/auth v13.5.0 PopupOperation from throwing
 * "INTERNAL ASSERTION FAILED: Pending promise was never set" when the cross-origin
 * OAuth helper iframe dispatches a duplicate authEvent while getIdpTask is in flight
 * or after pendingPromise has already settled.
 */
function installPopupOperationAssertionGuard(authInstance: Auth): void {
  try {
    const patchResolver = (resolverObj: Record<string, unknown> | null | undefined) => {
      if (!resolverObj || typeof resolverObj._initialize !== 'function') return;
      if (resolverObj.__luminaGuarded) return;
      resolverObj.__luminaGuarded = true;

      const origInit = resolverObj._initialize.bind(resolverObj) as (
        a: Auth
      ) => Promise<Record<string, unknown>>;

      resolverObj._initialize = async (a: Auth) => {
        const manager = await origInit(a);
        if (
          manager &&
          typeof manager.registerConsumer === 'function' &&
          !manager.__luminaConsumerGuarded
        ) {
          manager.__luminaConsumerGuarded = true;
          const origRegister = manager.registerConsumer.bind(manager) as (
            consumer: Record<string, unknown>
          ) => void;

          manager.registerConsumer = (consumer: Record<string, unknown>) => {
            if (consumer && !consumer.__luminaPopupGuarded) {
              consumer.__luminaPopupGuarded = true;

              const origResolve =
                typeof consumer.resolve === 'function'
                  ? (consumer.resolve as (cred: unknown) => void).bind(consumer)
                  : null;
              const origReject =
                typeof consumer.reject === 'function'
                  ? (consumer.reject as (err: unknown) => void).bind(consumer)
                  : null;
              const origOnAuthEvent =
                typeof consumer.onAuthEvent === 'function'
                  ? (consumer.onAuthEvent as (ev: unknown) => Promise<void>).bind(
                      consumer
                    )
                  : null;

              if (origResolve) {
                consumer.resolve = (cred: unknown) => {
                  if (!consumer.pendingPromise) return;
                  origResolve(cred);
                };
              }
              if (origReject) {
                consumer.reject = (err: unknown) => {
                  if (!consumer.pendingPromise) return;
                  origReject(err);
                };
              }
              if (origOnAuthEvent) {
                let eventHandled = false;
                consumer.onAuthEvent = async (ev: unknown) => {
                  if (!consumer.pendingPromise || eventHandled) return;
                  eventHandled = true;
                  try {
                    await origOnAuthEvent(ev);
                  } catch {
                    // Safely ignore duplicate post-settlement popup rejections
                  }
                };
              }
            }
            origRegister(consumer);
          };
        }
        return manager;
      };
    };

    const internalAuth = authInstance as unknown as Record<string, unknown>;
    patchResolver(
      internalAuth._popupRedirectResolver as Record<string, unknown> | undefined
    );
    const defaultResolverProto = (
      browserPopupRedirectResolver as unknown as {
        prototype?: Record<string, unknown>;
      }
    )?.prototype;
    patchResolver(defaultResolverProto);
  } catch {
    // Ignore if internal structure differs
  }
}

function clearStaleFirebaseAuthEvents(): void {
  try {
    for (const storage of [localStorage, sessionStorage]) {
      const keysToRemove: string[] = [];
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (
          key &&
          (key.startsWith('firebase:authEvent:') ||
            key.startsWith('firebase:pendingRedirect:'))
        ) {
          keysToRemove.push(key);
        }
      }
      for (const k of keysToRemove) {
        storage.removeItem(k);
      }
    }
  } catch {
    // Ignore storage access errors
  }
}

const resolvedConfig = resolveFirebaseConfig();

let firebaseApp: FirebaseApp | null = null;
let firestoreDb: Firestore | null = null;
let firebaseAuth: Auth | null = null;

if (resolvedConfig) {
  try {
    clearStaleFirebaseAuthEvents();
    firebaseApp = initializeApp(resolvedConfig);
    firestoreDb = getFirestore(firebaseApp, resolvedConfig.firestoreDatabaseId);
    firebaseAuth = getAuth(firebaseApp);
    installPopupOperationAssertionGuard(firebaseAuth);
  } catch (err) {
    console.warn('Firebase initialization warning:', err);
  }
}

export const db = firestoreDb;
export const auth = firebaseAuth;
export const isFirebaseConfigured = Boolean(firestoreDb && firebaseAuth);

/**
 * Mandatory structured Firestore error handler conforming to FirestoreErrorInfo.
 */
export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentUser = firebaseAuth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Mandatory startup connection check to verify Firestore reachability.
 */
export async function testConnection(): Promise<boolean> {
  if (!firestoreDb) return false;
  try {
    await getDocFromServer(doc(firestoreDb, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    // A permission error on /test/connection still proves online reachability to Firestore
    return true;
  }
}

function formatTimestamp(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') {
    return val;
  }
  return new Date().toISOString();
}

const syncedUserUids = new Set<string>();

/**
 * Syncs public user profile (/users/{uid}) and isolated PII (/users/{uid}/private/info)
 * while respecting Pillar 12 createdAt immutability on existing documents.
 */
export async function syncUserProfileToFirestore(user: User): Promise<void> {
  if (!firestoreDb || !user.emailVerified) return;

  const displayName = (user.displayName || 'LuminaFind User').slice(0, 100);
  const photoURL = user.photoURL ? user.photoURL.slice(0, 500) : undefined;

  const publicPath = 'users';
  const publicDocRef = doc(firestoreDb, publicPath, user.uid);

  try {
    const existingPublicSnap = await getDoc(publicDocRef);
    if (!existingPublicSnap.exists()) {
      await setDoc(publicDocRef, {
        uid: user.uid,
        displayName,
        ...(photoURL ? { photoURL } : {}),
        createdAt: serverTimestamp(),
      });
    } else {
      const existingData = existingPublicSnap.data();
      const nameChanged = existingData.displayName !== displayName;
      const photoChanged = Boolean(photoURL && existingData.photoURL !== photoURL);
      if (nameChanged || photoChanged) {
        const updatePayload: Record<string, unknown> = { displayName };
        if (photoURL) {
          updatePayload.photoURL = photoURL;
        }
        await updateDoc(publicDocRef, updatePayload);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, publicPath);
  }

  if (user.email) {
    const cleanEmail = user.email.slice(0, 254);
    const privatePath = `users/${user.uid}/private`;
    const privateDocRef = doc(firestoreDb, privatePath, 'info');
    try {
      const existingPrivateSnap = await getDoc(privateDocRef);
      if (!existingPrivateSnap.exists()) {
        await setDoc(privateDocRef, {
          uid: user.uid,
          email: cleanEmail,
          createdAt: serverTimestamp(),
        });
      } else if (existingPrivateSnap.data().email !== cleanEmail) {
        await updateDoc(privateDocRef, {
          email: cleanEmail,
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, privatePath);
    }
  }

  syncedUserUids.add(user.uid);
}

let activeSignInPromise: Promise<UserProfile> | null = null;

export async function signInWithGoogle(): Promise<UserProfile> {
  if (!firebaseAuth) {
    throw new Error('Firebase Auth is not initialized.');
  }
  if (activeSignInPromise) {
    return activeSignInPromise;
  }

  activeSignInPromise = (async () => {
    clearStaleFirebaseAuthEvents();
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    try {
      const result = await signInWithPopup(firebaseAuth, provider);
      await syncUserProfileToFirestore(result.user);
      return {
        uid: result.user.uid,
        displayName: result.user.displayName || 'Verified User',
        email: result.user.email,
        photoURL: result.user.photoURL,
        emailVerified: result.user.emailVerified,
      };
    } catch (err) {
      // If PopupOperation threw a post-settlement assertion but auth.currentUser succeeded
      const fallbackUser = firebaseAuth.currentUser;
      if (fallbackUser) {
        await syncUserProfileToFirestore(fallbackUser);
        return {
          uid: fallbackUser.uid,
          displayName: fallbackUser.displayName || 'Verified User',
          email: fallbackUser.email,
          photoURL: fallbackUser.photoURL,
          emailVerified: fallbackUser.emailVerified,
        };
      }
      throw err;
    } finally {
      activeSignInPromise = null;
    }
  })();

  return activeSignInPromise;
}

export async function signOutUser(): Promise<void> {
  if (!firebaseAuth) return;
  if (firebaseAuth.currentUser) {
    syncedUserUids.delete(firebaseAuth.currentUser.uid);
  }
  await signOut(firebaseAuth);
}

export function subscribeToAuthChanges(
  callback: (user: UserProfile | null) => void
): () => void {
  if (!firebaseAuth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(firebaseAuth, (fbUser) => {
    if (!fbUser) {
      callback(null);
      return;
    }
    if (fbUser.emailVerified && !syncedUserUids.has(fbUser.uid)) {
      void syncUserProfileToFirestore(fbUser).catch(() => {
        // Handled inside syncUserProfileToFirestore
      });
    }
    callback({
      uid: fbUser.uid,
      displayName: fbUser.displayName || 'Verified User',
      email: fbUser.email,
      photoURL: fbUser.photoURL,
      emailVerified: fbUser.emailVerified,
    });
  });
}

export function subscribeToPublicItems(
  uid: string | null,
  onItems: (items: ItemReport[]) => void
): () => void {
  if (!firestoreDb || !uid) {
    onItems(loadLocalItems());
    return () => {};
  }

  const path = 'items';
  const q = query(
    collection(firestoreDb, path),
    where('status', 'in', [
      ItemStatus.REPORTED,
      ItemStatus.MATCHED,
      ItemStatus.PENDING_VERIFICATION,
      ItemStatus.VERIFIED,
      ItemStatus.RECOVERED,
    ]),
    limit(50)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const fetched: ItemReport[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: d.id,
          ownerId: d.ownerId,
          reporterName: d.reporterName,
          type: d.type,
          status: d.status as ItemStatus,
          title: d.title,
          description: d.description,
          category: d.category,
          primaryColor: d.primaryColor,
          secondaryColor: d.secondaryColor,
          brandModel: d.brandModel,
          distinctiveMarks: d.distinctiveMarks,
          locationName: d.locationName,
          latitude: Number(d.latitude),
          longitude: Number(d.longitude),
          eventTimestamp: d.eventTimestamp,
          imageUrl: d.imageUrl,
          finderQuestions: Array.isArray(d.finderQuestions)
            ? d.finderQuestions.map((qItem: unknown) => String(qItem))
            : undefined,
          createdAt: formatTimestamp(d.createdAt),
          updatedAt: formatTimestamp(d.updatedAt),
        };
      });
      onItems(fetched);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToUserMatches(
  uid: string | null,
  onMatches: (matches: ItemMatch[]) => void
): () => void {
  if (!firestoreDb || !uid) {
    onMatches(loadLocalMatches());
    return () => {};
  }

  const path = 'matches';
  const q = query(
    collection(firestoreDb, path),
    where('ownerId', '==', uid),
    limit(50)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const fetched: ItemMatch[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: d.id,
          lostItemId: d.lostItemId,
          foundItemId: d.foundItemId,
          ownerId: d.ownerId,
          overallScore: Number(d.overallScore),
          semanticScore: Number(d.semanticScore),
          spatialScore: Number(d.spatialScore),
          temporalScore: Number(d.temporalScore),
          distanceKm: Number(d.distanceKm),
          timeDeltaHours: Number(d.timeDeltaHours),
          reasoning: d.reasoning,
          status: d.status,
          createdAt: formatTimestamp(d.createdAt),
          updatedAt: formatTimestamp(d.updatedAt),
        };
      });
      onMatches(fetched);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToUserNotifications(
  uid: string | null,
  onNotifications: (notifications: UserNotification[]) => void
): () => void {
  if (!firestoreDb || !uid) {
    onNotifications(loadLocalNotifications());
    return () => {};
  }

  const path = 'notifications';
  const q = query(
    collection(firestoreDb, path),
    where('recipientId', '==', uid),
    limit(40)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const fetched: UserNotification[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: d.id,
          recipientId: d.recipientId,
          senderId: d.senderId,
          title: d.title,
          message: d.message,
          read: Boolean(d.read),
          createdAt: formatTimestamp(d.createdAt),
        };
      });
      onNotifications(fetched);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToChannelMessages(
  uid: string | null,
  onMessages: (messages: CommunityChannelMessage[]) => void
): () => void {
  if (!firestoreDb || !uid) {
    onMessages(loadLocalChannelMessages());
    return () => {};
  }

  const path = 'channel_messages';
  const q = query(
    collection(firestoreDb, path),
    where('channelId', 'in', [
      'general-sightings',
      'found-photo-drops',
      'timepieces-jewelry',
      'tech-audio-gear',
      'bags-keys-documents',
    ]),
    limit(50)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const fetched: CommunityChannelMessage[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: d.id,
          channelId: d.channelId as ChannelCategoryId,
          senderId: d.senderId,
          senderName: d.senderName,
          senderRole: d.senderRole,
          postType: d.postType,
          message: d.message,
          locationName: d.locationName,
          imageUrl: d.imageUrl,
          linkedItemId: d.linkedItemId,
          verificationQuestionPrompt: d.verificationQuestionPrompt,
          sightedCount: Number(d.sightedCount) || 0,
          helpfulCount: Number(d.helpfulCount) || 0,
          createdAt: formatTimestamp(d.createdAt),
        };
      });
      onMessages(fetched);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function persistChannelMessage(
  msg: CommunityChannelMessage,
  isAuthenticatedLive: boolean
): Promise<void> {
  saveLocalChannelMessage(msg);

  if (!firestoreDb || !isAuthenticatedLive || !firebaseAuth?.currentUser?.emailVerified) {
    return;
  }

  const path = 'channel_messages';
  try {
    const payload: Record<string, unknown> = {
      id: msg.id,
      channelId: msg.channelId,
      senderId: msg.senderId,
      senderName: msg.senderName.slice(0, 100),
      senderRole: msg.senderRole,
      postType: msg.postType,
      message: msg.message.slice(0, 800),
      locationName: msg.locationName.slice(0, 140),
      sightedCount: msg.sightedCount,
      helpfulCount: msg.helpfulCount,
      createdAt: serverTimestamp(),
    };
    if (msg.imageUrl && msg.imageUrl.length <= 350000) {
      payload.imageUrl = msg.imageUrl;
    }
    if (msg.linkedItemId) {
      payload.linkedItemId = msg.linkedItemId.slice(0, 128);
    }
    if (msg.verificationQuestionPrompt) {
      payload.verificationQuestionPrompt = msg.verificationQuestionPrompt.slice(0, 240);
    }

    await setDoc(doc(firestoreDb, path, msg.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function persistItemReport(
  item: ItemReport,
  isAuthenticatedLive: boolean
): Promise<void> {
  saveLocalItem(item);

  if (!firestoreDb || !isAuthenticatedLive || !firebaseAuth?.currentUser?.emailVerified) {
    return;
  }

  const itemPath = 'items';
  try {
    const payload: Record<string, unknown> = {
      id: item.id,
      ownerId: item.ownerId,
      reporterName: item.reporterName.slice(0, 100),
      type: item.type,
      status: item.status,
      title: item.title.slice(0, 120),
      description: item.description.slice(0, 1200),
      category: item.category.slice(0, 60),
      locationName: item.locationName.slice(0, 140),
      latitude: item.latitude,
      longitude: item.longitude,
      eventTimestamp: item.eventTimestamp.slice(0, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (item.primaryColor) payload.primaryColor = item.primaryColor.slice(0, 40);
    if (item.secondaryColor) payload.secondaryColor = item.secondaryColor.slice(0, 40);
    if (item.brandModel) payload.brandModel = item.brandModel.slice(0, 100);
    if (item.distinctiveMarks) payload.distinctiveMarks = item.distinctiveMarks.slice(0, 400);
    if (item.imageUrl && item.imageUrl.length <= 350000) {
      payload.imageUrl = item.imageUrl;
    }
    if (item.finderQuestions && item.finderQuestions.length > 0) {
      payload.finderQuestions = item.finderQuestions
        .slice(0, 3)
        .map((qStr) => qStr.slice(0, 240));
    }

    await setDoc(doc(firestoreDb, itemPath, item.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, itemPath);
  }

  if (
    item.type === 'found' &&
    item.verificationTraits &&
    item.verificationTraits.length > 0
  ) {
    const secretPath = 'item_secrets';
    try {
      await setDoc(doc(firestoreDb, secretPath, item.id), {
        itemId: item.id,
        ownerId: item.ownerId,
        verificationTraits: item.verificationTraits
          .slice(0, 3)
          .map((t) => t.slice(0, 240)),
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, secretPath);
    }
  }
}

export async function updateItemStatusInStore(
  itemId: string,
  newStatus: ItemStatus,
  isAuthenticatedLive: boolean
): Promise<void> {
  updateLocalItemStatus(itemId, newStatus);

  if (!firestoreDb || !isAuthenticatedLive || !firebaseAuth?.currentUser?.emailVerified) {
    return;
  }

  if (SEED_ITEMS.some((s) => s.id === itemId) || LEGACY_FAKE_SEED_IDS.has(itemId)) {
    return;
  }

  const path = 'items';
  try {
    const itemRef = doc(firestoreDb, path, itemId);
    const snap = await getDoc(itemRef);
    if (
      !snap.exists() ||
      snap.data().ownerId !== firebaseAuth.currentUser.uid ||
      snap.data().status === 'Recovered' ||
      snap.data().status === newStatus
    ) {
      return;
    }
    await updateDoc(itemRef, {
      status: newStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function persistItemMatch(
  match: ItemMatch,
  isAuthenticatedLive: boolean
): Promise<void> {
  saveLocalMatch(match);

  if (!firestoreDb || !isAuthenticatedLive || !firebaseAuth?.currentUser?.emailVerified) {
    return;
  }

  const involvesSeed =
    LEGACY_FAKE_SEED_IDS.has(match.lostItemId) ||
    LEGACY_FAKE_SEED_IDS.has(match.foundItemId);
  if (involvesSeed) {
    return;
  }

  const path = 'matches';
  try {
    const matchRef = doc(firestoreDb, path, match.id);
    const existingSnap = await getDoc(matchRef);
    if (!existingSnap.exists()) {
      const lostSnap = await getDoc(doc(firestoreDb, 'items', match.lostItemId));
      const foundSnap =
        match.foundItemId === match.lostItemId
          ? lostSnap
          : await getDoc(doc(firestoreDb, 'items', match.foundItemId));
      if (!lostSnap.exists() || !foundSnap.exists()) {
        return;
      }

      await setDoc(matchRef, {
        id: match.id,
        lostItemId: match.lostItemId,
        foundItemId: match.foundItemId,
        ownerId: match.ownerId,
        overallScore: match.overallScore,
        semanticScore: match.semanticScore,
        spatialScore: match.spatialScore,
        temporalScore: match.temporalScore,
        distanceKm: match.distanceKm,
        timeDeltaHours: match.timeDeltaHours,
        reasoning: match.reasoning.slice(0, 1000),
        status: match.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingData = existingSnap.data();
      if (
        existingData.ownerId === firebaseAuth.currentUser.uid &&
        existingData.status !== 'Recovered' &&
        existingData.status !== 'Rejected' &&
        existingData.status !== match.status
      ) {
        await updateDoc(matchRef, {
          status: match.status,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function persistVerificationRecord(
  record: VerificationRecord,
  isAuthenticatedLive: boolean
): Promise<void> {
  if (!firestoreDb || !isAuthenticatedLive || !firebaseAuth?.currentUser?.emailVerified) {
    return;
  }
  if (SEED_MATCHES.some((m) => m.id === record.matchId) || LEGACY_FAKE_SEED_IDS.has(record.matchId)) {
    return;
  }

  const path = 'verifications';
  try {
    const matchSnap = await getDoc(doc(firestoreDb, 'matches', record.matchId));
    if (!matchSnap.exists()) {
      return;
    }
    await setDoc(doc(firestoreDb, path, record.id), {
      id: record.id,
      matchId: record.matchId,
      claimantId: record.claimantId,
      verdict: record.verdict,
      confidence: record.confidence,
      reasoning: record.reasoning.slice(0, 1000),
      handoffSummary: record.handoffSummary.slice(0, 1000),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function persistUserNotification(
  notification: UserNotification,
  isAuthenticatedLive: boolean
): Promise<void> {
  saveLocalNotification(notification);

  if (!firestoreDb || !isAuthenticatedLive || !firebaseAuth?.currentUser?.emailVerified) {
    return;
  }

  const path = 'notifications';
  try {
    await setDoc(doc(firestoreDb, path, notification.id), {
      id: notification.id,
      recipientId: notification.recipientId,
      senderId: notification.senderId,
      title: notification.title.slice(0, 140),
      message: notification.message.slice(0, 600),
      read: notification.read,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// --- Clean Local State Persistence Helpers (Zero Fake Seed Data) ---

const LEGACY_STORAGE_KEYS = [
  'luminafind_items_v1',
  'luminafind_items_v2',
  'luminafind_matches_v1',
  'luminafind_matches_v2',
  'luminafind_notifs_v1',
  'luminafind_notifs_v2',
  'luminafind_channels_v1',
  'luminafind_channels_v2',
];

function purgeLegacyFakeStorage(): void {
  try {
    for (const key of LEGACY_STORAGE_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors
  }
}

purgeLegacyFakeStorage();

const LOCAL_ITEMS_KEY = 'luminafind_real_items_v3';
const LOCAL_MATCHES_KEY = 'luminafind_real_matches_v3';
const LOCAL_NOTIFS_KEY = 'luminafind_real_notifs_v3';
const LOCAL_CHANNELS_KEY = 'luminafind_real_channels_v3';

export function loadLocalItems(): ItemReport[] {
  try {
    const raw = localStorage.getItem(LOCAL_ITEMS_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item: ItemReport) => item && item.id && !LEGACY_FAKE_SEED_IDS.has(item.id)
    );
  } catch {
    return [];
  }
}

export function saveLocalItem(item: ItemReport): ItemReport[] {
  const existing = loadLocalItems();
  const updated = [item, ...existing.filter((i) => i.id !== item.id)];
  try {
    localStorage.setItem(LOCAL_ITEMS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
  return updated;
}

export function updateLocalItemStatus(itemId: string, status: ItemStatus): ItemReport[] {
  const existing = loadLocalItems();
  const updated = existing.map((item) =>
    item.id === itemId ? { ...item, status, updatedAt: new Date().toISOString() } : item
  );
  try {
    localStorage.setItem(LOCAL_ITEMS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore
  }
  return updated;
}

export function loadLocalMatches(): ItemMatch[] {
  try {
    const raw = localStorage.getItem(LOCAL_MATCHES_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (m: ItemMatch) =>
        m &&
        m.id &&
        !LEGACY_FAKE_SEED_IDS.has(m.id) &&
        !LEGACY_FAKE_SEED_IDS.has(m.lostItemId) &&
        !LEGACY_FAKE_SEED_IDS.has(m.foundItemId)
    );
  } catch {
    return [];
  }
}

export function saveLocalMatch(match: ItemMatch): ItemMatch[] {
  const existing = loadLocalMatches();
  const updated = [match, ...existing.filter((m) => m.id !== match.id)];
  try {
    localStorage.setItem(LOCAL_MATCHES_KEY, JSON.stringify(updated));
  } catch {
    // Ignore
  }
  return updated;
}

export function loadLocalNotifications(): UserNotification[] {
  try {
    const raw = localStorage.getItem(LOCAL_NOTIFS_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (n: UserNotification) => n && n.id && !LEGACY_FAKE_SEED_IDS.has(n.id)
    );
  } catch {
    return [];
  }
}

export function saveLocalNotification(notif: UserNotification): UserNotification[] {
  const existing = loadLocalNotifications();
  const updated = [notif, ...existing.filter((n) => n.id !== notif.id)];
  try {
    localStorage.setItem(LOCAL_NOTIFS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore
  }
  return updated;
}

export function loadLocalChannelMessages(): CommunityChannelMessage[] {
  try {
    const raw = localStorage.getItem(LOCAL_CHANNELS_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (msg: CommunityChannelMessage) =>
        msg && msg.id && !LEGACY_FAKE_SEED_IDS.has(msg.id)
    );
  } catch {
    return [];
  }
}

export function saveLocalChannelMessage(
  msg: CommunityChannelMessage
): CommunityChannelMessage[] {
  const existing = loadLocalChannelMessages();
  const updated = [msg, ...existing.filter((m) => m.id !== msg.id)];
  try {
    localStorage.setItem(LOCAL_CHANNELS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore
  }
  return updated;
}

export async function fetchUserOwnedItemsOnce(uid: string): Promise<ItemReport[]> {
  if (!firestoreDb) return loadLocalItems();
  const path = 'items';
  try {
    const q = query(
      collection(firestoreDb, path),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ItemReport);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
