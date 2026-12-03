// حماية كل مسارات /api/admin/* : لا يمرّ إلا من يملك جلسة مدير صالحة.
import { isAuthenticated, sameOrigin } from '../../_lib/auth.js';
import { err } from '../../_lib/http.js';

export const onRequest = async ({ request, env, next }) => {
  const { pathname } = new URL(request.url);

  // الاستثناء الوحيد: تسجيل الدخول نفسه
  if (pathname === '/api/admin/login') return next();

  if (!(await isAuthenticated(request, env))) return err(401, 'unauthorized');

  // الطلبات المعدِّلة يجب أن تأتي من نفس الموقع (حماية CSRF إضافية فوق SameSite=Strict)
  if (request.method !== 'GET' && request.method !== 'HEAD' && !sameOrigin(request)) {
    return err(403, 'bad_origin');
  }
  return next();
};
