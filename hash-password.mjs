// اختياري: يولّد بصمة PBKDF2 لكلمة المرور بدلاً من تخزينها كنص في Cloudflare.
//
// الاستعمال (على جهازك، يتطلب Node 18+):
//   node tools/hash-password.mjs "كلمة-المرور-التي-تختارها"
//
// ثم ضع الناتج في Cloudflare كسرّ باسم ADMIN_PASSWORD_HASH (وليس في أي ملف).
import { webcrypto as crypto } from 'node:crypto';

const password = process.argv[2];
if (!password || password.length < 10) {
  console.error('اكتب كلمة مرور من 10 أحرف على الأقل:  node tools/hash-password.mjs "كلمتك"');
  process.exit(1);
}

const b64u = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const iterations = 100000; // الحدّ الأقصى المسموح في Cloudflare Workers
const salt = crypto.getRandomValues(new Uint8Array(16));
const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);

console.log(`pbkdf2$${iterations}$${b64u(salt)}$${b64u(bits)}`);
