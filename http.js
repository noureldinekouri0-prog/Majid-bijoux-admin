// أدوات HTTP مشتركة

export class HttpError extends Error {
  constructor(status, message, extra) {
    super(message);
    this.status = status;
    this.extra = extra || {};
  }
}

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      ...headers
    }
  });
}

export function err(status, message, extra = {}) {
  return json({ error: message, ...extra }, status);
}

// قراءة JSON بحدّ أقصى للحجم
export async function readJson(request, maxBytes = 64 * 1024) {
  const text = await request.text();
  if (text.length > maxBytes) throw new HttpError(413, 'too_large');
  try {
    const v = JSON.parse(text);
    if (v === null || typeof v !== 'object') throw new Error('not object');
    return v;
  } catch (e) {
    throw new HttpError(400, 'invalid_json');
  }
}

// يلتقط الأخطاء ويحوّلها إلى ردود JSON مناسبة
export function handle(fn) {
  return async (ctx) => {
    try {
      if (!ctx.env.DB) throw new HttpError(500, 'db_not_bound');
      return await fn(ctx);
    } catch (e) {
      if (e instanceof HttpError) return err(e.status, e.message, e.extra);
      console.error('Unhandled error:', e && e.stack ? e.stack : e);
      return err(500, 'server_error');
    }
  };
}

export function clientIp(request) {
  return request.headers.get('CF-Connecting-IP') || 'unknown';
}
