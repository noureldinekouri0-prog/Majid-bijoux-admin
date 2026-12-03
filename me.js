// GET /api/admin/me — للتحقق من أن الجلسة ما زالت صالحة (الحماية في _middleware.js)
import { json } from '../../_lib/http.js';

export const onRequestGet = async () => json({ ok: true });
