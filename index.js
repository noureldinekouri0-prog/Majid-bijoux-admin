// GET /api/admin/orders — آخر 200 طلب مع عناصرها
import { json, handle } from '../../../_lib/http.js';

export const onRequestGet = handle(async ({ env }) => {
  const { results: orders } = await env.DB
    .prepare('SELECT * FROM orders ORDER BY created_at DESC, id DESC LIMIT 200')
    .all();
  const { results: items } = await env.DB
    .prepare(
      `SELECT oi.* FROM order_items oi
       JOIN (SELECT id FROM orders ORDER BY created_at DESC, id DESC LIMIT 200) o ON o.id = oi.order_id
       ORDER BY oi.id ASC`
    )
    .all();

  const byOrder = new Map();
  for (const it of items) {
    if (!byOrder.has(it.order_id)) byOrder.set(it.order_id, []);
    byOrder.get(it.order_id).push(it);
  }
  return json(orders.map((o) => ({ ...o, items: byOrder.get(o.id) || [] })));
});
