# MAJID BIJOUX — الموقع + لوحة الإدارة (Cloudflare Pages · D1 · R2)

الموقع بتصميمه الأصلي كما هو، وأُضيف إليه:

- لوحة إدارة على **`/admin`** (إضافة/تعديل/حذف المنتجات، رفع الصور، المخزون، جدول المنتجات، إدارة الطلبات).
- قاعدة بيانات **D1** تحفظ المنتجات والطلبات بشكل دائم، ومخزن **R2** لصور المنتجات.
- نموذج طلب في صفحة السلة يحفظ طلبات الزبائن في D1 (مع إمكانية إرسال التفاصيل عبر واتساب).
- رابط **Admin** في تذييل الموقع.

المنتجات الاثنا عشر الحالية وصورها **لا تُحذف**: تُنقل إلى قاعدة البيانات عبر `seed.sql`، وتبقى صورها في `public/img`.

---

## هيكل المشروع

```
majid-bijoux/
├─ public/            ← الموقع (HTML/CSS/JS) ولوحة /admin الثابتة
│  ├─ index.html …    ← صفحات الموقع (التصميم لم يتغير)
│  ├─ admin/          ← login.html · index.html · admin.js · admin.css
│  └─ img/ js/ css/
├─ functions/         ← الواجهة البرمجية (Cloudflare Pages Functions)
│  ├─ api/            ← المنتجات والطلبات والصور وتسجيل الدخول
│  └─ admin/_middleware.js   ← يحمي /admin: الزائر لا يرى شيئاً
├─ schema.sql         ← جداول قاعدة البيانات
├─ seed.sql           ← نقل المنتجات الحالية إلى القاعدة
├─ wrangler.toml      ← ربط D1 و R2
└─ tools/hash-password.mjs   ← (اختياري) بصمة مشفّرة لكلمة المرور
```

## كيف تعمل الحماية

| الأمر | التنفيذ |
|---|---|
| كلمة المرور | تُخزَّن كـ **Secret** في Cloudflare فقط، لا في أي ملف JavaScript أو GitHub |
| الجلسة | كوكي `HttpOnly` + `SameSite=Strict` + `Secure`، موقَّعة (HMAC) وتنتهي بعد 8 ساعات |
| الزائر | `/admin` يحوّله إلى صفحة الدخول، وكود لوحة الإدارة (`admin.js`) لا يُرسل إلا للمدير |
| الواجهة | كل مسارات `/api/admin/*` ترفض الطلب بدون جلسة (401)، وترفض الطلبات القادمة من موقع آخر (CSRF) |
| التخمين | بعد 5 محاولات خاطئة يُقفل الدخول 15 دقيقة لكل عنوان IP |
| الصور | تُقبل JPG/PNG/WebP/GIF فقط (يُفحص محتوى الملف الحقيقي، ويُرفض SVG)، حتى 5 ميغابايت |
| الأسعار | عند الطلب يحسب الخادم المبلغ من قاعدة البيانات، لا من المتصفح |
| المخزون | قيد في القاعدة نفسها يمنع البيع بأكثر من المتوفر حتى لو وصل طلبان معاً |

---

## النشر خطوة بخطوة

### قبل البدء
- حساب مجاني على [cloudflare.com](https://dash.cloudflare.com/sign-up).
- حساب على [GitHub](https://github.com) (للطريقة أ) **أو** تثبيت [Node.js](https://nodejs.org) (للطريقة ب).
- ملاحظة: Cloudflare R2 يطلب إضافة وسيلة دفع لتفعيله، لكن الاستعمال الصغير ضمن الحصة المجانية (10 غيغابايت) لا يكلّف شيئاً.

### الخطوة 1 — إنشاء قاعدة البيانات D1
1. من لوحة Cloudflare: **Storage & Databases ← D1 SQL Database ← Create database**.
2. الاسم: `majid-bijoux-db` ← Create.
3. انسخ **Database ID** (يظهر في صفحة القاعدة) واحتفظ به.
4. افتح تبويب **Console** في صفحة القاعدة:
   - الصق **كامل محتوى `schema.sql`** ← **Execute**.
   - ثم الصق **كامل محتوى `seed.sql`** ← **Execute**.
   - (إن اعترضت الواجهة على تعدد الجمل، نفّذ كل جملة `CREATE`/`INSERT` على حدة.)
5. تأكد: نفّذ `SELECT COUNT(*) FROM products;` ← يجب أن يظهر **12**.

### الخطوة 2 — إنشاء مخزن الصور R2
**Storage & Databases ← R2 Object Storage ← Create bucket** ← الاسم: `majid-bijoux-images` ← Create.
(اترك الحاوية **خاصة**؛ الموقع يقدّم الصور عبر `/api/img/...`.)

### الخطوة 3 — ربط الأسماء
افتح `wrangler.toml` واستبدل قيمة `database_id` بالـ Database ID الذي نسخته. **لا تغيّر** `binding = "DB"` ولا `binding = "IMAGES"`.

### الخطوة 4 — النشر (اختر طريقة واحدة)

#### الطريقة أ — عبر GitHub (بدون سطر أوامر، الأسهل)
1. أنشئ مستودعاً خاصاً (Private) في GitHub وارفع إليه **محتويات المجلد كلها** (`public` و`functions` و`schema.sql` و`seed.sql` و`wrangler.toml` …) بحيث تكون هذه المجلدات في جذر المستودع.
2. في Cloudflare: **Workers & Pages ← Create ← Pages ← Connect to Git** ← اختر المستودع.
3. الإعدادات:
   - Framework preset: **None**
   - Build command: **(اتركه فارغاً)**
   - Build output directory: **`public`**
4. اضغط **Save and Deploy** (قد يفشل أول نشر قبل إضافة الأسرار — لا بأس، تابع الخطوة 5 ثم أعد النشر).

#### الطريقة ب — عبر سطر الأوامر (Wrangler)
من داخل مجلد المشروع:
```bash
npx wrangler login
npx wrangler d1 execute majid-bijoux-db --remote --file=schema.sql   # إن لم تنفّذها من اللوحة
npx wrangler d1 execute majid-bijoux-db --remote --file=seed.sql
npx wrangler pages project create majid-bijoux --production-branch main
npx wrangler pages deploy public --project-name majid-bijoux
```

### الخطوة 5 — كلمة مرور المدير (أهم خطوة أمنية)
في Cloudflare: **Workers & Pages ← مشروعك ← Settings ← Variables and Secrets ← Add** (للبيئة **Production**، النوع **Secret**):

| الاسم | القيمة |
|---|---|
| `ADMIN_PASSWORD` | كلمة مرور قوية (12 حرفاً فأكثر) تختارها أنت |
| `SESSION_SECRET` | نص عشوائي طويل (48 حرفاً فأكثر)، مثلاً من `openssl rand -base64 48` أو من أي مولّد كلمات مرور |

بالسطر الأوامر: `npx wrangler pages secret put ADMIN_PASSWORD --project-name majid-bijoux` ثم `... SESSION_SECRET ...`.

**بعد إضافة الأسرار أعد النشر** (Deployments ← ⋯ ← Retry deployment، أو `git push` جديد، أو أعد أمر `pages deploy`).

> خيار أقوى (اختياري): بدل `ADMIN_PASSWORD` ولّد بصمة على جهازك: `node tools/hash-password.mjs "كلمتك"` ثم ضع الناتج في سرّ باسم `ADMIN_PASSWORD_HASH`، وبذلك لا تُخزَّن كلمة المرور نفسها في Cloudflare أيضاً.

### الخطوة 6 — الدخول
افتح `https://اسم-مشروعك.pages.dev/admin` ← أدخل كلمة المرور ← ستجد المنتجات الاثني عشر في الجدول.
(يمكنك ربط نطاقك الخاص من **Custom domains** في المشروع.)

### الخطوة 7 — إعدادات الموقع العامة
في `public/js/config.js`: ضع **رقم واتساب** بالصيغة الدولية (مثل `213XXXXXXXXX`) وأي هاتف/بريد/عنوان تريد إظهاره. هذه معلومات عامة بطبيعتها (تظهر للزوار)، وليست أسراراً.

---

## الاستعمال اليومي

- **إضافة منتج**: «+ إضافة منتج» ← الاسم والفئة والسعر والكمية والوصف ← اختر صورة ← حفظ. يظهر فوراً في الموقع.
- **تعديل سريع**: غيّر الكمية مباشرة من الجدول (تُحفظ تلقائياً)، أو بدّل مفتاح «الظهور» لإخفاء منتج دون حذفه.
- **السعر الفارغ** = «السعر عند الطلب». **المخزون الفارغ** = غير متتبَّع (متوفر دائماً). عند الوصول إلى 0 يظهر «نفد المخزون» ويُمنع الطلب.
- **الطلبات**: تبويب «الطلبات»: غيّر الحالة (جديد ← مؤكد ← شحن ← تسليم)، أضف ملاحظة داخلية، راسل الزبون واتساب، أو احذف الطلب. **إلغاء الطلب يعيد المخزون تلقائياً.**
- المنتجات القديمة تبقى بصورها المؤقتة؛ استبدل الصورة بالضغط على «تعديل» ← اختيار ملف جديد.

## تجربة محلية (اختياري)
```bash
cp .dev.vars.example .dev.vars          # عدّل القيم
npx wrangler d1 execute majid-bijoux-db --local --file=schema.sql
npx wrangler d1 execute majid-bijoux-db --local --file=seed.sql
npx wrangler pages dev public
```

## استكشاف الأخطاء

| الرسالة / العَرَض | الحل |
|---|---|
| «لم يتم إعداد كلمة المرور…» (`not_configured`) | أضف `ADMIN_PASSWORD` و`SESSION_SECRET` (≥ 16 حرفاً) ثم **أعد النشر** |
| «قاعدة البيانات D1 غير مربوطة» (`db_not_bound`) | تأكد أن الربط اسمه `DB` بالضبط (Settings ← Bindings أو `wrangler.toml`) ثم أعد النشر |
| «مخزن الصور R2 غير مربوط» | الربط يجب أن يسمى `IMAGES` |
| فشل النشر بسبب `database_id` | لم تستبدل النص الافتراضي في `wrangler.toml` بالـ ID الحقيقي |
| الموقع يعرض المنتجات القديمة بعد التعديل | الموقع يقرأ من `/api/products`؛ إن فشلت الواجهة يعرض قائمة احتياطية من `js/products.js`. افتح `/api/products` للتأكد |
| «محاولات كثيرة» عند الدخول | انتظر 15 دقيقة |
| نسيت كلمة المرور | غيّر قيمة السرّ `ADMIN_PASSWORD` في Cloudflare ثم أعد النشر |

## نسخ احتياطي
```bash
npx wrangler d1 export majid-bijoux-db --remote --output=backup.sql
```
احتفظ بنسخة دورية. الصور محفوظة في R2.

## حدود النظام
- مدير واحد (كلمة مرور واحدة).
- لا يوجد دفع إلكتروني: الطلب يُسجَّل ثم يُؤكَّد مع الزبون يدوياً/عبر واتساب.
- الأسعار أعداد صحيحة (دون كسور).
