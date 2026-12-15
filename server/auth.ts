import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { checkRateLimit, getDb, saveDb } from './store.ts';

// Runtime HMAC signing secret (process.env.SESSION_SECRET or ephemeral randomBytes(32) per server boot)
const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  process.env.CRON_SECRET ||
  crypto.randomBytes(32).toString('hex');

export const ADMIN_LOGIN_PATH = process.env.ADMIN_LOGIN_PATH || '/x-7f3k9-panel';

export interface AdminSessionPayload {
  email: string;
  name: string;
  role: 'SUPERADMIN' | 'ADMIN';
  exp: number;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function signAdminToken(payload: AdminSessionPayload): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

export function verifyAdminToken(token: string): AdminSessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(body)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(body, 'base64url').toString('utf8')
    ) as AdminSessionPayload;
    if (!parsed.email || parsed.exp < Date.now()) return null;

    // Re-verify active admin allowlist in DB on every request
    const db = getDb();
    const admin = db.admins.find(
      (a) => a.email.toLowerCase() === parsed.email.toLowerCase() && a.active
    );
    if (!admin) return null;
    return {
      email: admin.email,
      name: admin.name,
      role: admin.role,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export function getAllowedAdminEmails(): string[] {
  const db = getDb();
  const envEmails = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const dbEmails = db.admins.filter((a) => a.active).map((a) => a.email.toLowerCase());
  return Array.from(new Set([...envEmails, ...dbEmails]));
}

export function getAuthStatus() {
  const db = getDb();
  const envPasscodeSet = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim());
  return {
    needsSetup: !envPasscodeSet && !db.adminCredentialHash,
    firebaseConfigured: Boolean(
      process.env.FIREBASE_PROJECT_ID &&
        process.env.FIREBASE_CLIENT_EMAIL &&
        process.env.FIREBASE_PRIVATE_KEY
    ),
    allowedDomainsNote: 'Hanya email terdaftar di tabel Admin yang diizinkan masuk.',
  };
}

export function verifyOriginSameHost(req: Request): boolean {
  const origin = req.get('origin');
  if (!origin) return true; // Non-browser or same-origin navigation
  try {
    const originHost = new URL(origin).host;
    const reqHost = req.get('x-forwarded-host') || req.get('host');
    if (!reqHost) return true;
    return originHost === reqHost;
  } catch {
    return false;
  }
}

export function requireAdminAuth(req: Request, res: Response, next: NextFunction) {
  // Always return generic 404 when unauthenticated so hidden admin API cannot be probed
  const authHeader = req.get('authorization');
  let token = '';
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  }
  if (!token) {
    res.status(404).json({ error: 'Not Found' });
    return;
  }
  const session = verifyAdminToken(token);
  if (!session) {
    res.status(404).json({ error: 'Not Found' });
    return;
  }
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !verifyOriginSameHost(req)) {
    res.status(404).json({ error: 'Not Found' });
    return;
  }
  (req as Request & { adminSession: AdminSessionPayload }).adminSession = session;
  next();
}

export function attemptAdminLogin(
  ip: string,
  emailRaw: string,
  passcodeRaw: string,
  isInitialClaim: boolean
): { ok: true; token: string; admin: AdminSessionPayload } | { ok: false } {
  // Lockout after 8 failed attempts in 15 mins
  if (!checkRateLimit(`admin-login:${ip}`, 15, 15 * 60 * 1000)) {
    return { ok: false };
  }

  const email = emailRaw.trim().toLowerCase();
  const db = getDb();

  // Check allowlist
  const allowed = getAllowedAdminEmails();
  if (!allowed.includes(email)) {
    return { ok: false };
  }

  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode) {
    const a = Buffer.from(passcodeRaw);
    const b = Buffer.from(envPasscode);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { ok: false };
    }
  } else if (!db.adminCredentialHash) {
    // First-run setup claim
    if (!isInitialClaim || passcodeRaw.length < 6) {
      return { ok: false };
    }
    db.adminCredentialHash = hashPassword(passcodeRaw);
    saveDb(db);
  } else {
    if (!verifyPassword(passcodeRaw, db.adminCredentialHash)) {
      return { ok: false };
    }
  }

  let admin = db.admins.find((a) => a.email.toLowerCase() === email);
  if (!admin) {
    admin = {
      id: `adm-${crypto.randomBytes(4).toString('hex')}`,
      email,
      name: email.split('@')[0],
      role: 'SUPERADMIN',
      active: true,
      lastLoginAt: new Date().toISOString(),
    };
    db.admins.push(admin);
  } else {
    admin.lastLoginAt = new Date().toISOString();
  }
  saveDb(db);

  const payload: AdminSessionPayload = {
    email: admin.email,
    name: admin.name,
    role: admin.role,
    exp: Date.now() + 5 * 24 * 60 * 60 * 1000,
  };
  return {
    ok: true,
    token: signAdminToken(payload),
    admin: payload,
  };
}
