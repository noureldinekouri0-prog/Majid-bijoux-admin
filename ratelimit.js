// حدّ بسيط للمحاولات مخزَّن في D1 (يمنع تخمين كلمة المرور وإغراق الطلبات)

export async function rlCount(db, key, windowMs) {
  const row = await db.prepare('SELECT count, start FROM rate_limits WHERE key = ?').bind(key).first();
  if (!row) return 0;
  if (Date.now() - row.start > windowMs) return 0;
  return row.count;
}

export async function rlHit(db, key, windowMs) {
  const now = Date.now();
  await db
    .prepare(
      `INSERT INTO rate_limits (key, count, start) VALUES (?, 1, ?)
       ON CONFLICT(key) DO UPDATE SET
         count = CASE WHEN ? - start > ? THEN 1 ELSE count + 1 END,
         start = CASE WHEN ? - start > ? THEN ? ELSE start END`
    )
    .bind(key, now, now, windowMs, now, windowMs, now)
    .run();
}

export async function rlClear(db, key) {
  await db.prepare('DELETE FROM rate_limits WHERE key = ?').bind(key).run();
}
