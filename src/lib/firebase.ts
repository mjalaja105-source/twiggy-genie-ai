import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { OrderRecord, Restaurant, UserProfile } from '../../shared/types.ts';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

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
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: { providerId?: string | null; email?: string | null }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export const signInWithGoogle = () => signInWithPopup(auth, googleProvider);
export const signOutFirebase = () => signOut(auth);

const ALLOWED_CITIES = new Set(['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune']);

export async function syncProfileToFirestore(profile: UserProfile): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return;
  const path = `users/${fbUser.uid}`;
  try {
    await setDoc(doc(db, 'users', fbUser.uid), {
      uid: fbUser.uid,
      displayName: profile.name.slice(0, 100),
      email: (fbUser.email ?? profile.email).slice(0, 200),
      city: ALLOWED_CITIES.has(profile.city) ? profile.city : 'Bengaluru',
      diet: profile.diet,
      allergens: profile.allergens.slice(0, 10),
      budget: Math.min(50000, Math.max(50, profile.budget)),
      spicePreference: Math.min(5, Math.max(0, profile.spice_preference)),
      deliveryAddress: profile.delivery_address.slice(0, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Firestore profile sync skipped:', err);
  }
}

export async function syncFavoriteToFirestore(rest: Restaurant, favorited: boolean): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return;
  const path = `users/${fbUser.uid}/favorites/${rest.id}`;
  try {
    const ref = doc(db, 'users', fbUser.uid, 'favorites', rest.id);
    if (favorited) {
      await setDoc(ref, {
        userId: fbUser.uid,
        restaurantId: rest.id,
        restaurantName: rest.name.slice(0, 120),
        cuisine: rest.cuisine.slice(0, 60),
        city: rest.city.slice(0, 60),
        createdAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(ref);
    }
  } catch (err) {
    console.warn('Firestore favorite sync skipped:', path, err);
  }
}

export async function syncOrderToFirestore(order: OrderRecord): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return;
  try {
    const ref = doc(db, 'users', fbUser.uid, 'orders', order.id);
    await setDoc(ref, {
      userId: fbUser.uid,
      orderId: order.id,
      restaurantId: order.restaurant_id,
      restaurantName: order.restaurant_name.slice(0, 120),
      status: order.status,
      total: order.totals.total,
      itemCount: Math.max(1, order.totals.item_count),
      etaMinutes: order.totals.eta_minutes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Firestore order sync skipped:', err);
  }
}

export async function fetchFirestoreOrders(): Promise<string[]> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return [];
  const path = `users/${fbUser.uid}/orders`;
  try {
    const q = query(collection(db, path), where('userId', '==', fbUser.uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.id);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

// Run one-time startup check safely
testFirestoreConnection().catch(() => undefined);
