// POST /api/admin/upload — رفع صورة منتج إلى R2 (للمدير فقط)
import { json, handle, HttpError } from '../../_lib/http.js';
import { removeImageIfUnused } from '../../_lib/products.js';

const MAX_BYTES = 5 * 1024 * 1024;

// نتحقق من نوع الملف الحقيقي من أول بايتات الملف، لا من الاسم ولا من الـ MIME القادم من المتصفح
function sniff(b) {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: 'jpg', type: 'image/jpeg' };
  if (b.length > 12 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { ext: 'png', type: 'image/png' };
  if (b.length > 12 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return { ext: 'gif', type: 'image/gif' };
  if (b.length > 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
      b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return { ext: 'webp', type: 'image/webp' };
  return null;
}

// DELETE /api/admin/upload?url=/api/img/<key> — يحذف صورة مرفوعة لم تُحفظ مع منتج (لا يحذف صورة مستعملة)
export const onRequestDelete = handle(async ({ request, env }) => {
  const url = new URL(request.url).searchParams.get('url') || '';
  if (!/^\/api\/img\/[a-f0-9-]{36}\.(jpg|png|webp|gif)$/.test(url)) throw new HttpError(400, 'invalid_image');
  await removeImageIfUnused(env, url);
  return json({ ok: true });
});

export const onRequestPost = handle(async ({ request, env }) => {
  if (!env.IMAGES) throw new HttpError(500, 'r2_not_bound');

  const declared = Number(request.headers.get('content-length') || 0);
  if (declared > MAX_BYTES + 64 * 1024) throw new HttpError(413, 'file_too_large');

  let form;
  try {
    form = await request.formData();
  } catch (e) {
    throw new HttpError(400, 'invalid_form');
  }
  const file = form.get('file');
  if (!file || typeof file !== 'object' || typeof file.arrayBuffer !== 'function') throw new HttpError(400, 'file_required');
  if (file.size > MAX_BYTES) throw new HttpError(413, 'file_too_large');

  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniff(bytes);
  if (!kind) throw new HttpError(415, 'unsupported_image_type');

  const key = crypto.randomUUID() + '.' + kind.ext;
  await env.IMAGES.put(key, bytes, { httpMetadata: { contentType: kind.type } });
  return json({ ok: true, url: '/api/img/' + key }, 201);
});
