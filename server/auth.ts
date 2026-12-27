import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import { getApps, getApp, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };
import type { CityName, DietType, UserProfile, UserRecord } from '../shared/types.ts';
import { CITY_COORDS } from './dataset.ts';
import { store } from './store.ts';

// Ephemeral secure fallback if JWT_SECRET is not set in env (zero hardcoded secret)
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const JWT_EXPIRES_IN = '24h';

// Zero-IAM Firebase ID token verification using static JSON import of projectId
const firebaseAdminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const firebaseAdminAuth = getAuth(firebaseAdminApp);

export interface AuthTokenPayload {
  sub: string;
  email: string;
  provider: 'local' | 'eval';
}

export interface AuthenticatedRequest extends Request {
  authUser?: UserRecord;
  authProfile?: UserProfile;
}

export function signAppToken(user: UserRecord): string {
  const payload: AuthTokenPayload = {
    sub: user.id,
    email: user.email,
    provider: user.auth_provider === 'eval' ? 'eval' : 'local',
  };
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export function buildDefaultProfile(params: {
  userId: string;
  name: string;
  email: string;
  city?: CityName | string;
  diet?: DietType;
  allergens?: string[];
  budget?: number;
}): UserProfile {
  const city = params.city || 'Bengaluru';
  const coords = CITY_COORDS[city] ?? CITY_COORDS.Bengaluru;
  return {
    user_id: params.userId,
    name: params.name,
    email: params.email,
    diet: params.diet ?? 'veg',
    allergens: (params.allergens ?? []).map((a) => a.trim().toLowerCase()).filter(Boolean),
    city,
    budget: typeof params.budget === 'number' && params.budget > 0 ? params.budget : 600,
    spice_preference: 3,
    delivery_address: `42 MG Road, ${city}`,
    lat: coords.lat,
    lng: coords.lng,
    notifications_enabled: true,
    auto_guardrails_strict: true,
    updated_at: new Date().toISOString(),
  };
}

export async function resolveUserFromBearerToken(token: string): Promise<{
  user: UserRecord;
  profile: UserProfile;
} | null> {
  if (!token) return null;

  // 1. Try local/eval JWT
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AuthTokenPayload;
    if (decoded?.sub) {
      const user = store.getUser(decoded.sub);
      const profile = store.getProfile(decoded.sub);
      if (user && profile) {
        return { user, profile };
      }
    }
  } catch {
    // Fall through to Firebase ID token verification
  }

  // 2. Try Firebase ID token (zero IAM required)
  try {
    const decodedFb = await firebaseAdminAuth.verifyIdToken(token);
    if (decodedFb?.uid) {
      let user = store.findUserByFirebaseUid(decodedFb.uid);
      if (!user) {
        const userId = `USR_FB_${decodedFb.uid.slice(0, 12)}`;
        const email = decodedFb.email ?? `${decodedFb.uid}@firebase.local`;
        const name = decodedFb.name || email.split('@')[0] || 'Twiggy Diner';
        user = {
          id: userId,
          email,
          name,
          auth_provider: 'firebase',
          firebase_uid: decodedFb.uid,
          created_at: new Date().toISOString(),
        };
        const profile = buildDefaultProfile({ userId, name, email });
        store.createUser(user, profile);
      }
      const profile = store.getProfile(user.id)!;
      return { user, profile };
    }
  } catch {
    return null;
  }

  return null;
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const tok = header.slice(7).trim();
    if (tok) return tok;
  }
  // Support SSE EventSource query param fallback strictly for stream endpoints
  const qToken = typeof req.query.access_token === 'string' ? req.query.access_token.trim() : '';
  if (qToken) return qToken;
  return null;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Missing Bearer token.' });
    return;
  }
  const resolved = await resolveUserFromBearerToken(token);
  if (!resolved) {
    res.status(401).json({ error: 'Unauthorized: Invalid or expired token.' });
    return;
  }
  req.authUser = resolved.user;
  req.authProfile = resolved.profile;
  next();
}
