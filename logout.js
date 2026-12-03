// POST /api/admin/logout
import { json } from '../../_lib/http.js';
import { clearCookie } from '../../_lib/auth.js';

export const onRequestPost = async ({ request }) => {
  const secure = new URL(request.url).protocol === 'https:';
  return json({ ok: true }, 200, { 'set-cookie': clearCookie(secure) });
};
