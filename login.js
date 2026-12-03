/* تسجيل دخول المدير — لا توجد أي كلمة مرور هنا؛ التحقق يتم في الخادم فقط */
(function () {
  'use strict';
  const form = document.getElementById('loginForm');
  const pw = document.getElementById('pw');
  const err = document.getElementById('err');
  const btn = document.getElementById('btn');

  const MESSAGES = {
    invalid_credentials: 'كلمة المرور غير صحيحة.',
    too_many_attempts: 'محاولات كثيرة. انتظر 15 دقيقة ثم حاول مجدداً.',
    not_configured: 'لم يتم إعداد كلمة المرور (ADMIN_PASSWORD و SESSION_SECRET) في Cloudflare بعد. راجع تعليمات الإعداد.',
    db_not_bound: 'قاعدة البيانات D1 غير مربوطة بعد (الاسم DB). راجع تعليمات الإعداد.',
    bad_origin: 'تم رفض الطلب لأنه لم يأتِ من الموقع نفسه.'
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.textContent = '';
    if (!pw.value) return;
    btn.disabled = true;
    btn.textContent = 'جارٍ التحقق…';
    try {
      const r = await fetch('/api/admin/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ password: pw.value })
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) {
        location.href = '/admin/';
        return;
      }
      err.textContent = MESSAGES[d.error] || 'حدث خطأ، حاول مجدداً.';
    } catch (e2) {
      err.textContent = 'تعذّر الاتصال بالخادم.';
    }
    btn.disabled = false;
    btn.textContent = 'دخول';
    pw.value = '';
    pw.focus();
  });
})();
