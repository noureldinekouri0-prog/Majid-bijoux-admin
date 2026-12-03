// GET /api/img/<key> — يقدّم صور المنتجات المخزَّنة في R2 (قراءة فقط، عامة)
const KEY_RE = /^[a-f0-9-]{36}\.(jpg|png|webp|gif)$/;

export const onRequestGet = async ({ params, env }) => {
  const key = String(params.key || '');
  if (!env.IMAGES || !KEY_RE.test(key)) return new Response('Not found', { status: 404 });

  const obj = await env.IMAGES.get(key);
  if (!obj) return new Response('Not found', { status: 404 });

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('etag', obj.httpEtag);
  headers.set('cache-control', 'public, max-age=31536000, immutable');
  headers.set('x-content-type-options', 'nosniff');
  return new Response(obj.body, { headers });
};
