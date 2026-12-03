-- MAJID BIJOUX — بنية قاعدة البيانات (Cloudflare D1)
-- آمن للتشغيل أكثر من مرة: لا يحذف أي بيانات موجودة.

CREATE TABLE IF NOT EXISTS products (
  id          TEXT PRIMARY KEY,
  cat         TEXT NOT NULL CHECK (cat IN ('rings','necklaces','bracelets','earrings')),
  name_ar     TEXT NOT NULL,
  name_fr     TEXT NOT NULL DEFAULT '',
  desc_ar     TEXT NOT NULL DEFAULT '',
  desc_fr     TEXT NOT NULL DEFAULT '',
  price       INTEGER,                      -- NULL = «السعر عند الطلب»
  stock       INTEGER CHECK (stock IS NULL OR stock >= 0),  -- NULL = غير متتبَّع (متوفر دائماً). القيد يمنع البيع بأكثر من المخزون حتى مع طلبين متزامنين
  image       TEXT NOT NULL DEFAULT '',     -- مثال: /img/ring.svg أو /api/img/<مفتاح R2>
  active      INTEGER NOT NULL DEFAULT 1,   -- 1 = ظاهر في المتجر
  sort        INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_products_cat ON products(cat, active, sort);

CREATE TABLE IF NOT EXISTS orders (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  code        TEXT NOT NULL UNIQUE,         -- رقم الطلب الظاهر للزبون مثل MB-7K3Q9X
  name        TEXT NOT NULL,
  phone       TEXT NOT NULL,
  address     TEXT NOT NULL DEFAULT '',
  note        TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'new'
              CHECK (status IN ('new','confirmed','shipped','delivered','cancelled')),
  total       INTEGER,                      -- NULL إذا كان أحد المنتجات بلا سعر
  lang        TEXT NOT NULL DEFAULT 'ar',
  admin_note  TEXT NOT NULL DEFAULT '',
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status, created_at);

CREATE TABLE IF NOT EXISTS order_items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id    INTEGER NOT NULL,
  product_id  TEXT NOT NULL,
  name        TEXT NOT NULL,                -- نسخة من اسم المنتج وقت الطلب
  price       INTEGER,                      -- نسخة من السعر وقت الطلب
  qty         INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_items_order ON order_items(order_id);

CREATE TABLE IF NOT EXISTS rate_limits (
  key    TEXT PRIMARY KEY,
  count  INTEGER NOT NULL,
  start  INTEGER NOT NULL
);
