// المصادقة: جلسة موقَّعة (HMAC) في كوكي HttpOnly. لا توجد كلمة مرور في أي ملف.
//
// الأسرار تُحفظ في Cloudflare (Settings → Variables and Secrets):
//   ADMIN_PASSWORD        كلمة مرور المدير (أو استعمل ADMIN_PASSWORD_HASH بدلاً منها)
//   ADMIN_PASSWORD_HASH   اختياري: بصمة PBKDF2 من tools/hash-password.mjs
//   SESSION_SECRET        نص عشوائي طويل (32 حرفاً فأكثر) لتوقيع الجلسات

const enc = new TextEncoder();
const dec = new TextDecoder();

export const COOKIE_NAME = 'mb_admin';
export const SESSION_SECONDS = 8 * 60 * 60; // 8 ساعات

function b64u(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64uToBytes(str) {
  let s = String(str).replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function hmacKey(secret) {
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function signToken(payload, secret) {
  const body = b64u(enc.encode(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(body));
  return body + '.' + b64u(sig);
}

export async function verifyToken(token, secret) {
  if (!token || !secret || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  try {
    const ok = await crypto.subtle.verify('HMAC', await hmacKey(secret), b64uToBytes(parts[1]), enc.encode(parts[0]));
    if (!ok) return null;
    const payload = JSON.parse(dec.decode(b64uToBytes(parts[0])));
    if (!payload || typeof payload.exp !== 'number' || payload.exp < Date.now() / 1000) return null;
    return payload;
  } catch (e) {
    return null;
  }
}

export function getCookie(request, name) {
  const header = request.headers.get('cookie') || '';
  const parts = header.split(';');
  for (const p of parts) {
    const i = p.indexOf('=');
    if (i < 0) continue;
    if (p.slice(0, i).trim() === name) return p.slice(i + 1).trim();
  }
  return null;
}

export async function isAuthenticated(request, env) {
  if (!env.SESSION_SECRET) return false;
  const payload = await verifyToken(getCookie(request, COOKIE_NAME), env.SESSION_SECRET);
  return !!payload;
}

export function sessionCookie(token, secure) {
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_SECONDS}` + (secure ? '; Secure' : '');
}

export function clearCookie(secure) {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0` + (secure ? '; Secure' : '');
}

// الطلبات التي تعدّل البيانات يجب أن تأتي من نفس الموقع
export function sameOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  return origin === new URL(request.url).origin;
}

// مقارنة بزمن ثابت (عبر مقارنة بصمتَي SHA-256)
export async function safeEqual(a, b) {
  const [x, y] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(String(a))),
    crypto.subtle.digest('SHA-256', enc.encode(String(b)))
  ]);
  const xa = new Uint8Array(x), ya = new Uint8Array(y);
  let diff = 0;
  for (let i = 0; i < xa.length; i++) diff |= xa[i] ^ ya[i];
  return diff === 0;
}

async function verifyPbkdf2(password, stored) {
  // الصيغة: pbkdf2$<iterations>$<salt b64url>$<hash b64url>
  const parts = String(stored).split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  const iterations = parseInt(parts[1], 10);
  if (!Number.isInteger(iterations) || iterations < 1000 || iterations > 100000) return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: b64uToBytes(parts[2]), iterations },
    key,
    256
  );
  return safeEqual(b64u(bits), parts[3]);
}

export async function checkPassword(password, env) {
  if (env.ADMIN_PASSWORD_HASH) return verifyPbkdf2(password, env.ADMIN_PASSWORD_HASH);
  if (env.ADMIN_PASSWORD) return safeEqual(password, env.ADMIN_PASSWORD);
  return false;
}
