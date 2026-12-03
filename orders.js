// POST /api/orders — إنشاء طلب من الزبون (الأسعار تُحسب من القاعدة وليس من المتصفح)
import { json, handle, readJson, HttpError, clientIp } from '../_lib/http.js';
import { rlCount, rlHit } from '../_lib/ratelimit.js';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const WINDOW = 10 * 60 * 1000;

function orderCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  let s = '';
  for (const b of bytes) s += ALPHABET[b % ALPHABET.length];
  return 'MB-' + s;
}

const clean = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '');

export const onRequestPost = handle(async ({ request, env }) => {
  const db = env.DB;
  const key = 'order:' + clientIp(request);
  if ((await rlCount(db, key, WINDOW)) >= 8) throw new HttpError(429, 'too_many_requests');
  await rlHit(db, key, WINDOW);

  const body = await readJson(request, 16 * 1024);
  const name = clean(body.name, 80);
  const phone = clean(body.phone, 30);
  const address = clean(body.address, 250);
  const note = clean(body.note, 500);
  const lang = body.lang === 'fr' ? 'fr' : 'ar';

  if (name.length < 2) throw new HttpError(400, 'name_required');
  if (!/^[+\d][\d\s().-]{5,}$/.test(phone)) throw new HttpError(400, 'phone_invalid');

  // دمج العناصر المكررة والتحقق منها
  const wanted = new Map();
  const rawItems = Array.isArray(body.items) ? body.items.slice(0, 30) : [];
  for (const it of rawItems) {
    const id = it && typeof it.id === 'string' ? it.id.slice(0, 64) : '';
    const qty = it ? Number(it.qty) : 0;
    if (!id || !Number.isInteger(qty) || qty < 1 || qty > 99) throw new HttpError(400, 'invalid_items');
    wanted.set(id, Math.min((wanted.get(id) || 0) + qty, 99));
  }
  if (wanted.size === 0) throw new HttpError(400, 'empty_cart');

  const ids = [...wanted.keys()];
  const { results } = await db
    .prepare(`SELECT * FROM products WHERE active = 1 AND id IN (${ids.map(() => '?').join(',')})`)
    .bind(...ids)
    .all();
  const byId = new Map(results.map((p) => [p.id, p]));

  let total = 0;
  let allPriced = true;
  const lines = [];
  for (const [id, qty] of wanted) {
    const p = byId.get(id);
    if (!p) throw new HttpError(400, 'product_unavailable', { id });
    if (p.stock !== null && p.stock < qty) throw new HttpError(409, 'insufficient_stock', { id, available: p.stock });
    if (p.price === null) allPriced = false;
    else total += p.price * qty;
    lines.push({ p, qty });
  }

  const code = orderCode();
  const now = Date.now();
  const stmts = [
    db
      .prepare(
        `INSERT INTO orders (code, name, phone, address, note, status, total, lang, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'new', ?, ?, ?, ?)`
      )
      .bind(code, name, phone, address, note, allPriced ? total : null, lang, now, now)
  ];
  for (const { p, qty } of lines) {
    stmts.push(
      db
        .prepare(
          `INSERT INTO order_items (order_id, product_id, name, price, qty)
           VALUES ((SELECT id FROM orders WHERE code = ?), ?, ?, ?, ?)`
        )
        .bind(code, p.id, p.name_ar, p.price, qty)
    );
    if (p.stock !== null) {
      stmts.push(
        db
          .prepare('UPDATE products SET stock = stock - ?, updated_at = ? WHERE id = ? AND stock IS NOT NULL')
          .bind(qty, now, p.id)
      );
    }
  }
  try {
    await db.batch(stmts); // عملية واحدة ذرّية: إما كل شيء أو لا شيء
  } catch (e) {
    // قيد CHECK على المخزون: طلب آخر سبقنا إلى آخر القطع
    if (/CHECK constraint|constraint failed/i.test(String((e && e.message) || e))) throw new HttpError(409, 'insufficient_stock');
    throw e;
  }

  return json({ ok: true, code, total: allPriced ? total : null }, 201);
});
