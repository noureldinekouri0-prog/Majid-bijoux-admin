// PUT    /api/admin/orders/:id — تغيير حالة الطلب أو ملاحظة المدير
// DELETE /api/admin/orders/:id — حذف الطلب
//
// المخزون: يُخصم عند إنشاء الطلب. عند تحويل الطلب إلى «ملغى» يُعاد المخزون،
// وعند إعادته من «ملغى» إلى حالة أخرى يُخصم من جديد.
import { json, handle, readJson, HttpError } from '../../../_lib/http.js';

const STATUSES = ['new', 'confirmed', 'shipped', 'delivered', 'cancelled'];

export const onRequestPut = handle(async ({ request, env, params }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id)) throw new HttpError(400, 'invalid_id');

  const order = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first();
  if (!order) throw new HttpError(404, 'not_found');

  const body = await readJson(request, 8 * 1024);
  const now = Date.now();
  const stmts = [];
  let status = order.status;
  let adminNote = order.admin_note;

  if (body.status !== undefined) {
    if (!STATUSES.includes(body.status)) throw new HttpError(400, 'invalid_status');
    status = body.status;
  }
  if (body.admin_note !== undefined) {
    adminNote = typeof body.admin_note === 'string' ? body.admin_note.trim().slice(0, 1000) : '';
  }

  if (status !== order.status && (status === 'cancelled' || order.status === 'cancelled')) {
    const { results: items } = await env.DB.prepare('SELECT * FROM order_items WHERE order_id = ?').bind(id).all();
    for (const it of items) {
      if (status === 'cancelled') {
        stmts.push(
          env.DB
            .prepare('UPDATE products SET stock = stock + ?, updated_at = ? WHERE id = ? AND stock IS NOT NULL')
            .bind(it.qty, now, it.product_id)
        );
      } else {
        stmts.push(
          env.DB
            .prepare('UPDATE products SET stock = stock - ?, updated_at = ? WHERE id = ? AND stock IS NOT NULL')
            .bind(it.qty, now, it.product_id)
        );
      }
    }
  }

  stmts.push(
    env.DB.prepare('UPDATE orders SET status = ?, admin_note = ?, updated_at = ? WHERE id = ?').bind(status, adminNote, now, id)
  );
  try {
    await env.DB.batch(stmts);
  } catch (e) {
    if (/CHECK constraint|constraint failed/i.test(String((e && e.message) || e))) throw new HttpError(409, 'insufficient_stock');
    throw e;
  }

  const row = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first();
  return json(row);
});

export const onRequestDelete = handle(async ({ env, params }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id)) throw new HttpError(400, 'invalid_id');
  const order = await env.DB.prepare('SELECT id FROM orders WHERE id = ?').bind(id).first();
  if (!order) throw new HttpError(404, 'not_found');

  await env.DB.batch([
    env.DB.prepare('DELETE FROM order_items WHERE order_id = ?').bind(id),
    env.DB.prepare('DELETE FROM orders WHERE id = ?').bind(id)
  ]);
  return json({ ok: true });
});
