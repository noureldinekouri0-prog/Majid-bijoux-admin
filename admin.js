/* MAJID BIJOUX — لوحة الإدارة
   هذا الملف لا يُقدَّم إلا لمن سجّل الدخول (يحميه functions/admin/_middleware.js).
   كل بيانات العملاء تُعرض عبر textContent فقط لمنع أي حقن (XSS). */
(function () {
  'use strict';

  const DEFAULT_CC = '213'; // رمز الدولة لأرقام الهاتف التي تبدأ بصفر (عدّله إن لزم)
  const CATS = { rings: 'الخواتم', necklaces: 'القلائد', bracelets: 'الأساور', earrings: 'الأقراط' };
  const PLACEHOLDER = { rings: '/img/ring.svg', necklaces: '/img/necklace.svg', bracelets: '/img/bracelet.svg', earrings: '/img/earring.svg' };
  const STATUS = { new: 'جديد', confirmed: 'مؤكَّد', shipped: 'قيد الشحن', delivered: 'تم التسليم', cancelled: 'ملغى' };
  const CURRENCY = (window.SITE && window.SITE.currency && window.SITE.currency.ar) || '';

  const ERR = {
    unauthorized: 'انتهت الجلسة، سجّل الدخول من جديد.',
    invalid_category: 'اختر فئة صحيحة.',
    name_required: 'اسم المنتج بالعربية مطلوب.',
    invalid_price: 'السعر يجب أن يكون رقماً صحيحاً (بدون فواصل).',
    invalid_stock: 'المخزون يجب أن يكون رقماً صحيحاً ≥ 0.',
    invalid_image: 'الصورة غير صالحة.',
    file_too_large: 'حجم الصورة كبير جداً (الحد 5 ميغابايت).',
    unsupported_image_type: 'نوع الصورة غير مدعوم. استعمل JPG أو PNG أو WebP أو GIF.',
    r2_not_bound: 'مخزن الصور R2 غير مربوط (الاسم IMAGES). راجع تعليمات الإعداد.',
    db_not_bound: 'قاعدة البيانات D1 غير مربوطة (الاسم DB). راجع تعليمات الإعداد.',
    not_found: 'العنصر غير موجود (ربما حُذف).',
    bad_origin: 'تم رفض الطلب (مصدر غير مطابق).',
    too_large: 'الطلب كبير جداً.',
    insufficient_stock: 'لا يكفي المخزون الحالي لإعادة تفعيل هذا الطلب. زِد المخزون أولاً.'
  };

  const state = { products: [], orders: [], tab: 'products', q: '', cat: 'all', ostatus: 'all' };

  /* ---------- أدوات ---------- */
  const $ = (s, r) => (r || document).querySelector(s);

  function el(tag, props, kids) {
    const n = document.createElement(tag);
    Object.keys(props || {}).forEach((k) => {
      const v = props[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v);
      else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected' || k === 'hidden') n[k] = v === true ? true : v;
      else n.setAttribute(k, v === true ? '' : v);
    });
    (kids || []).forEach((c) => {
      if (c === null || c === undefined || c === false) return;
      n.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
    });
    return n;
  }

  let toastTimer;
  function toast(msg, isErr) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'show' + (isErr ? ' err' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.className = ''; }, isErr ? 4500 : 2200);
  }
  const errText = (e) => ERR[e && e.code] || (e && e.message === 'Failed to fetch' ? 'تعذّر الاتصال بالخادم.' : 'حدث خطأ غير متوقع.');

  async function api(method, path, body, isForm) {
    const opts = { method, credentials: 'same-origin', headers: {} };
    if (body !== undefined && !isForm) {
      opts.headers['content-type'] = 'application/json';
      opts.body = JSON.stringify(body);
    } else if (isForm) {
      opts.body = body;
    }
    const r = await fetch(path, opts);
    if (r.status === 401) {
      location.href = '/admin/login';
      throw Object.assign(new Error('unauthorized'), { code: 'unauthorized' });
    }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(d.error || 'error'), { code: d.error, status: r.status, data: d });
    return d;
  }

  const fmt = (n) => Number(n).toLocaleString('fr-FR');
  const money = (n) => fmt(n) + (CURRENCY ? ' ' + CURRENCY : '');
  function fmtDate(ts) {
    try {
      return new Date(ts).toLocaleString('ar-DZ-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short' });
    } catch (e) {
      return new Date(ts).toLocaleString();
    }
  }
  function waNumber(phone) {
    let d = String(phone || '').replace(/\D/g, '');
    if (d.startsWith('00')) d = d.slice(2);
    else if (d.startsWith('0')) d = DEFAULT_CC + d.slice(1);
    return d;
  }

  /* ---------- نافذة منبثقة ---------- */
  function openModal(node, onClose) {
    const root = $('#modalRoot');
    const overlay = el('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true' }, [node]);
    function close() {
      overlay.remove();
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      if (onClose) onClose();
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    root.appendChild(overlay);
    return close;
  }

  function confirmBox(message, okLabel) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (v) => { if (!done) { done = true; close(); resolve(v); } };
      const box = el('div', { class: 'modal modal-sm' }, [
        el('p', { class: 'confirm-text', text: message }),
        el('div', { class: 'm-foot' }, [
          el('button', { class: 'btn btn-line', type: 'button', text: 'إلغاء', onclick: () => finish(false) }),
          el('button', { class: 'btn btn-danger', type: 'button', text: okLabel || 'حذف', onclick: () => finish(true) })
        ])
      ]);
      const close = openModal(box, () => { if (!done) { done = true; resolve(false); } });
    });
  }

  /* ---------- الإحصاءات ---------- */
  function renderStats() {
    const p = state.products;
    const out = p.filter((x) => x.stock !== null && x.stock <= 0).length;
    const newOrders = state.orders.filter((o) => o.status === 'new').length;
    const box = $('#stats');
    box.replaceChildren(
      el('div', { class: 'stat' }, [el('b', { text: p.length }), el('span', { text: 'منتج' })]),
      el('div', { class: 'stat' + (out ? ' warn' : '') }, [el('b', { text: out }), el('span', { text: 'نفد مخزونها' })]),
      el('div', { class: 'stat' }, [el('b', { text: state.orders.length }), el('span', { text: 'إجمالي الطلبات' })]),
      el('div', { class: 'stat' + (newOrders ? ' warn' : '') }, [el('b', { text: newOrders }), el('span', { text: 'طلبات جديدة' })])
    );
    const pill = $('#newPill');
    pill.hidden = newOrders === 0;
    pill.textContent = newOrders;
  }

  /* ---------- المنتجات ---------- */
  function filteredProducts() {
    const q = state.q.trim().toLowerCase();
    return state.products.filter((p) => {
      if (state.cat !== 'all' && p.cat !== state.cat) return false;
      if (!q) return true;
      return (p.name_ar + ' ' + p.name_fr + ' ' + p.id).toLowerCase().includes(q);
    });
  }

  async function patchProduct(id, data, okMsg) {
    try {
      const row = await api('PUT', '/api/admin/products/' + encodeURIComponent(id), data);
      const i = state.products.findIndex((x) => x.id === id);
      if (i > -1) state.products[i] = row;
      if (okMsg) toast(okMsg);
      return row;
    } catch (e) {
      toast(errText(e), true);
      return null;
    }
  }

  function productRow(p0) {
    // دائماً نقرأ أحدث نسخة من المنتج (التعديلات المباشرة تحدّث state دون إعادة رسم الصف)
    const cur = () => state.products.find((x) => x.id === p0.id) || p0;
    const p = p0;
    const stockIn = el('input', {
      class: 'stock-in' + (p.stock !== null && p.stock <= 0 ? ' zero' : ''),
      type: 'number', min: '0', step: '1', inputmode: 'numeric',
      placeholder: '∞', value: p.stock === null ? '' : String(p.stock), 'aria-label': 'المخزون'
    });
    stockIn.addEventListener('change', async () => {
      const raw = stockIn.value.trim();
      const val = raw === '' ? null : Number(raw);
      if (val !== null && (!Number.isInteger(val) || val < 0)) { toast(ERR.invalid_stock, true); stockIn.value = cur().stock === null ? '' : cur().stock; return; }
      const row = await patchProduct(p.id, { stock: val }, 'تم حفظ المخزون');
      if (row) { renderStats(); stockIn.classList.toggle('zero', row.stock !== null && row.stock <= 0); } else stockIn.value = cur().stock === null ? '' : cur().stock;
    });

    const sw = el('input', { type: 'checkbox', checked: !!p.active, 'aria-label': 'ظاهر في المتجر' });
    sw.addEventListener('change', async () => {
      const row = await patchProduct(p.id, { active: sw.checked }, sw.checked ? 'المنتج ظاهر الآن في المتجر' : 'تم إخفاء المنتج من المتجر');
      if (!row) sw.checked = !sw.checked;
    });

    return el('tr', {}, [
      el('td', { class: 'c-img', 'data-label': 'الصورة' }, [el('img', { class: 'thumb', src: p.image || PLACEHOLDER[p.cat], alt: '', loading: 'lazy' })]),
      el('td', { class: 'c-name pname', 'data-label': 'المنتج' }, [el('b', { text: p.name_ar }), p.name_fr ? el('small', { text: p.name_fr }) : null]),
      el('td', { 'data-label': 'الفئة', text: CATS[p.cat] || p.cat }),
      el('td', { 'data-label': 'السعر' }, [p.price === null ? el('span', { class: 'muted', text: 'عند الطلب' }) : el('span', { text: money(p.price) })]),
      el('td', { 'data-label': 'المخزون' }, [stockIn]),
      el('td', { 'data-label': 'الظهور' }, [el('label', { class: 'switch' }, [sw, el('span')])]),
      el('td', { class: 'c-act', 'data-label': '' }, [el('div', { class: 'row-actions' }, [
        el('button', { class: 'btn btn-line btn-sm', type: 'button', text: 'تعديل', onclick: () => openProductModal(cur()) }),
        el('button', { class: 'btn btn-danger btn-sm', type: 'button', text: 'حذف', onclick: () => deleteProduct(cur()) })
      ])])
    ]);
  }

  function renderProducts() {
    const body = $('#pBody');
    const list = filteredProducts();
    if (!list.length) {
      body.replaceChildren(el('tr', {}, [el('td', { colspan: '7', class: 'empty', text: state.products.length ? 'لا توجد نتائج مطابقة.' : 'لا توجد منتجات بعد. اضغط «+ إضافة منتج».' })]));
      return;
    }
    body.replaceChildren(...list.map(productRow));
  }

  async function deleteProduct(p) {
    const ok = await confirmBox('حذف «' + p.name_ar + '» نهائياً؟ سيُحذف من المتجر ومن قاعدة البيانات (وصورته المرفوعة إن وُجدت). لا يمكن التراجع.');
    if (!ok) return;
    try {
      await api('DELETE', '/api/admin/products/' + encodeURIComponent(p.id));
      state.products = state.products.filter((x) => x.id !== p.id);
      renderProducts();
      renderStats();
      toast('تم حذف المنتج');
    } catch (e) {
      toast(errText(e), true);
    }
  }

  /* ---------- تصغير الصورة قبل الرفع (صور الهاتف كبيرة) ---------- */
  async function prepareImage(file) {
    const MAX_DIM = 1600;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
    let bmp;
    try { bmp = await createImageBitmap(file); } catch (e) { return file; }
    const scale = Math.min(1, MAX_DIM / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size <= 1.5 * 1024 * 1024) { bmp.close && bmp.close(); return file; }
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close && bmp.close();
    const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.88));
    return blob && blob.size < file.size ? blob : file;
  }

  /* ---------- نموذج إضافة/تعديل منتج ---------- */
  function openProductModal(p) {
    const isNew = !p;
    const f = {
      cat: p ? p.cat : 'rings',
      name_ar: p ? p.name_ar : '', name_fr: p ? p.name_fr : '',
      desc_ar: p ? p.desc_ar : '', desc_fr: p ? p.desc_fr : '',
      price: p && p.price !== null ? String(p.price) : '',
      stock: p && p.stock !== null ? String(p.stock) : '',
      image: p ? p.image : '', active: p ? !!p.active : true
    };
    const pending = new Set(); // صور رُفعت في هذه النافذة ولم تُحفظ بعد
    let saved = false;

    const inp = (id, type, value, extra) => el('input', Object.assign({ id, type, value }, extra || {}));
    const catSel = el('select', { id: 'fCat' }, Object.keys(CATS).map((k) => el('option', { value: k, text: CATS[k], selected: k === f.cat })));
    const nameAr = inp('fNameAr', 'text', f.name_ar, { maxlength: '120', required: true });
    const nameFr = inp('fNameFr', 'text', f.name_fr, { maxlength: '120', dir: 'ltr' });
    const descAr = el('textarea', { id: 'fDescAr', rows: '3', maxlength: '2000', text: f.desc_ar });
    const descFr = el('textarea', { id: 'fDescFr', rows: '3', maxlength: '2000', dir: 'ltr', text: f.desc_fr });
    const price = inp('fPrice', 'number', f.price, { min: '0', step: '1', inputmode: 'numeric', placeholder: 'فارغ = السعر عند الطلب' });
    const stock = inp('fStock', 'number', f.stock, { min: '0', step: '1', inputmode: 'numeric', placeholder: 'فارغ = غير متتبَّع' });
    const active = el('input', { id: 'fActive', type: 'checkbox', checked: f.active });
    const err = el('p', { class: 'form-err', role: 'alert' });

    const preview = el('img', { src: f.image || PLACEHOLDER[f.cat], alt: 'معاينة' });
    const fileIn = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/gif', 'aria-label': 'رفع صورة' });
    const rmBtn = el('button', { class: 'btn btn-line btn-sm', type: 'button', text: 'إزالة الصورة', hidden: !f.image });
    const upState = el('small', { class: 'muted' });

    function dropPending(keep) {
      pending.forEach((u) => {
        if (u !== keep) api('DELETE', '/api/admin/upload?url=' + encodeURIComponent(u)).catch(() => {});
      });
      pending.forEach((u) => { if (u !== keep) pending.delete(u); });
    }

    fileIn.addEventListener('change', async () => {
      const file = fileIn.files && fileIn.files[0];
      if (!file) return;
      err.textContent = '';
      upState.textContent = 'جارٍ رفع الصورة…';
      fileIn.disabled = true;
      try {
        const blob = await prepareImage(file);
        const fd = new FormData();
        fd.append('file', blob, 'image');
        const res = await api('POST', '/api/admin/upload', fd, true);
        dropPending(null);
        pending.add(res.url);
        f.image = res.url;
        preview.src = res.url;
        rmBtn.hidden = false;
        upState.textContent = 'تم رفع الصورة ✓ (تُحفظ مع المنتج عند الضغط على «حفظ»)';
      } catch (e) {
        upState.textContent = '';
        err.textContent = errText(e);
      }
      fileIn.disabled = false;
      fileIn.value = '';
    });
    rmBtn.addEventListener('click', () => {
      dropPending(null);
      f.image = '';
      preview.src = PLACEHOLDER[catSel.value];
      rmBtn.hidden = true;
      upState.textContent = 'ستُستعمل الصورة الافتراضية للفئة.';
    });
    catSel.addEventListener('change', () => { if (!f.image) preview.src = PLACEHOLDER[catSel.value]; });

    const saveBtn = el('button', { class: 'btn btn-gold', type: 'submit', text: isNew ? 'إضافة المنتج' : 'حفظ التعديلات' });

    const form = el('form', { novalidate: true }, [
      el('div', { class: 'm-head' }, [
        el('h2', { text: isNew ? 'إضافة منتج جديد' : 'تعديل المنتج' }),
        el('button', { class: 'x', type: 'button', 'aria-label': 'إغلاق', text: '×', onclick: () => close() })
      ]),
      el('div', { class: 'm-body' }, [
        el('div', { class: 'field full' }, [el('label', { for: 'fNameAr', text: 'الاسم بالعربية *' }), nameAr]),
        el('div', { class: 'field full' }, [el('label', { for: 'fNameFr', text: 'الاسم بالفرنسية (اختياري)' }), nameFr]),
        el('div', { class: 'field' }, [el('label', { for: 'fCat', text: 'الفئة *' }), catSel]),
        el('div', { class: 'field' }, [el('label', { for: 'fPrice', text: 'السعر' + (CURRENCY ? ' (' + CURRENCY + ')' : '') }), price]),
        el('div', { class: 'field' }, [el('label', { for: 'fStock', text: 'الكمية في المخزون' }), stock]),
        el('div', { class: 'field' }, [el('label', { for: 'fActive', text: 'الظهور في المتجر' }), el('label', { class: 'switch' }, [active, el('span')])]),
        el('div', { class: 'field full' }, [el('label', { for: 'fDescAr', text: 'الوصف بالعربية' }), descAr]),
        el('div', { class: 'field full' }, [el('label', { for: 'fDescFr', text: 'الوصف بالفرنسية' }), descFr]),
        el('div', { class: 'field full' }, [
          el('label', { text: 'صورة المنتج (JPG / PNG / WebP — حتى 5 ميغابايت)' }),
          el('div', { class: 'img-box' }, [preview, el('div', { class: 'img-ctl' }, [fileIn, rmBtn, upState])])
        ]),
        el('div', { class: 'full' }, [err])
      ]),
      el('div', { class: 'm-foot' }, [
        el('button', { class: 'btn btn-line', type: 'button', text: 'إلغاء', onclick: () => close() }),
        saveBtn
      ])
    ]);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      err.textContent = '';
      const nameV = nameAr.value.trim();
      if (!nameV) { err.textContent = ERR.name_required; nameAr.focus(); return; }
      const num = (v, code) => {
        const s = v.trim();
        if (s === '') return null;
        const n = Number(s);
        if (!Number.isInteger(n) || n < 0) throw Object.assign(new Error(code), { code });
        return n;
      };
      let payload;
      try {
        payload = {
          cat: catSel.value, name_ar: nameV, name_fr: nameFr.value.trim(),
          desc_ar: descAr.value.trim(), desc_fr: descFr.value.trim(),
          price: num(price.value, 'invalid_price'), stock: num(stock.value, 'invalid_stock'),
          image: f.image, active: active.checked
        };
      } catch (ex) { err.textContent = errText(ex); return; }

      saveBtn.disabled = true;
      saveBtn.textContent = 'جارٍ الحفظ…';
      try {
        let row;
        if (isNew) {
          row = await api('POST', '/api/admin/products', payload);
          state.products.push(row);
        } else {
          row = await api('PUT', '/api/admin/products/' + encodeURIComponent(p.id), payload);
          const i = state.products.findIndex((x) => x.id === p.id);
          if (i > -1) state.products[i] = row;
        }
        saved = true;
        dropPending(f.image);
        close();
        renderProducts();
        renderStats();
        toast(isNew ? 'تمت إضافة المنتج' : 'تم حفظ التعديلات');
      } catch (ex) {
        err.textContent = errText(ex);
        saveBtn.disabled = false;
        saveBtn.textContent = isNew ? 'إضافة المنتج' : 'حفظ التعديلات';
      }
    });

    const box = el('div', { class: 'modal' }, [form]);
    const close = openModal(box, () => { if (!saved) dropPending(null); });
    nameAr.focus();
  }

  /* ---------- الطلبات ---------- */
  function renderOrderFilters() {
    const counts = { all: state.orders.length };
    Object.keys(STATUS).forEach((s) => { counts[s] = state.orders.filter((o) => o.status === s).length; });
    const keys = ['all'].concat(Object.keys(STATUS));
    $('#oFilters').replaceChildren(...keys.map((k) =>
      el('button', { class: 'chip' + (state.ostatus === k ? ' on' : ''), type: 'button', onclick: () => { state.ostatus = k; renderOrders(); } },
        [k === 'all' ? 'الكل' : STATUS[k], el('small', { text: counts[k] })])
    ));
  }

  async function patchOrder(o, data, okMsg) {
    try {
      const row = await api('PUT', '/api/admin/orders/' + o.id, data);
      Object.assign(o, row);
      toast(okMsg || 'تم الحفظ');
      // الإلغاء/الاستعادة يغيّر المخزون: نحدّث قائمة المنتجات
      if (data.status !== undefined) { await loadProducts(true); }
      renderOrders();
      renderStats();
      return true;
    } catch (e) {
      toast(errText(e), true);
      return false;
    }
  }

  function orderCard(o) {
    const sel = el('select', { 'aria-label': 'حالة الطلب' }, Object.keys(STATUS).map((k) => el('option', { value: k, text: STATUS[k], selected: k === o.status })));
    sel.addEventListener('change', async () => {
      const ok = await patchOrder(o, { status: sel.value }, 'تم تحديث حالة الطلب');
      if (!ok) sel.value = o.status;
    });
    const note = el('textarea', { rows: '2', maxlength: '1000', placeholder: 'ملاحظة داخلية (لا يراها الزبون)', text: o.admin_note || '' });
    const wa = waNumber(o.phone);

    return el('article', { class: 'order st-' + o.status }, [
      el('div', { class: 'o-head' }, [
        el('span', { class: 'o-code', dir: 'ltr', text: o.code }),
        el('span', { class: 'o-date', text: fmtDate(o.created_at) }),
        el('div', { class: 'field' }, [sel])
      ]),
      el('div', { class: 'o-body' }, [
        el('div', { class: 'o-col' }, [
          el('h4', { text: 'الزبون' }),
          el('p', {}, [el('b', { text: o.name })]),
          el('p', {}, [el('a', { class: 'link', href: 'tel:' + o.phone.replace(/[^\d+]/g, ''), dir: 'ltr', text: o.phone }), ' · ',
            wa ? el('a', { class: 'link', href: 'https://wa.me/' + wa, target: '_blank', rel: 'noopener', text: 'واتساب' }) : null]),
          o.address ? el('p', { text: o.address }) : null,
          o.note ? el('p', {}, [el('span', { class: 'muted', text: 'ملاحظة الزبون: ' }), o.note]) : null
        ]),
        el('div', { class: 'o-col' }, [
          el('h4', { text: 'المنتجات' }),
          el('ul', { class: 'o-items' }, (o.items || []).map((it) =>
            el('li', {}, [el('span', { text: it.name + ' × ' + it.qty }), el('span', { class: it.price === null ? 'muted' : '', text: it.price === null ? 'عند الطلب' : money(it.price * it.qty) })]))),
          el('div', { class: 'o-total' }, [el('span', { text: 'المجموع' }), el('span', { text: o.total === null ? 'يُحدَّد عند التأكيد' : money(o.total) })])
        ])
      ]),
      el('div', { class: 'o-foot' }, [
        note,
        el('button', { class: 'btn btn-line btn-sm', type: 'button', text: 'حفظ الملاحظة', onclick: () => patchOrder(o, { admin_note: note.value }, 'تم حفظ الملاحظة') }),
        el('button', { class: 'btn btn-danger btn-sm', type: 'button', text: 'حذف الطلب', onclick: () => deleteOrder(o) })
      ])
    ]);
  }

  function renderOrders() {
    renderOrderFilters();
    const list = state.orders.filter((o) => state.ostatus === 'all' || o.status === state.ostatus);
    const box = $('#oList');
    if (!list.length) {
      box.replaceChildren(el('p', { class: 'empty', text: state.orders.length ? 'لا توجد طلبات بهذه الحالة.' : 'لا توجد طلبات بعد. ستظهر هنا فور أن يطلب الزبائن من الموقع.' }));
      return;
    }
    box.replaceChildren(...list.map(orderCard));
  }

  async function deleteOrder(o) {
    const extra = o.status !== 'cancelled' && o.status !== 'delivered' ? ' (لن يعود المخزون تلقائياً — ألغِ الطلب أولاً إن أردت ذلك)' : '';
    if (!(await confirmBox('حذف الطلب ' + o.code + ' نهائياً؟' + extra))) return;
    try {
      await api('DELETE', '/api/admin/orders/' + o.id);
      state.orders = state.orders.filter((x) => x.id !== o.id);
      renderOrders();
      renderStats();
      toast('تم حذف الطلب');
    } catch (e) {
      toast(errText(e), true);
    }
  }

  /* ---------- التحميل ---------- */
  async function loadProducts(silent) {
    try {
      state.products = await api('GET', '/api/admin/products');
      renderProducts();
      renderStats();
    } catch (e) { if (!silent) toast(errText(e), true); }
  }
  async function loadOrders(silent) {
    try {
      state.orders = await api('GET', '/api/admin/orders');
      renderOrders();
      renderStats();
    } catch (e) { if (!silent) toast(errText(e), true); }
  }

  function setTab(tab) {
    state.tab = tab;
    document.querySelectorAll('.tab').forEach((b) => {
      const on = b.dataset.tab === tab;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $('#tabProducts').hidden = tab !== 'products';
    $('#tabOrders').hidden = tab !== 'orders';
    if (tab === 'orders') loadOrders(true);
  }

  /* ---------- الأحداث ---------- */
  document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
  $('#addBtn').addEventListener('click', () => openProductModal(null));
  $('#pSearch').addEventListener('input', (e) => { state.q = e.target.value; renderProducts(); });
  $('#pCat').addEventListener('change', (e) => { state.cat = e.target.value; renderProducts(); });
  $('#refreshBtn').addEventListener('click', async () => { await loadOrders(); toast('تم التحديث'); });
  $('#logoutBtn').addEventListener('click', async () => {
    try { await api('POST', '/api/admin/logout'); } catch (e) { /* ignore */ }
    location.href = '/admin/login';
  });

  // تحديث الطلبات بصمت كل دقيقة لتظهر الطلبات الجديدة
  setInterval(() => { if (document.visibilityState === 'visible') loadOrders(true); }, 60000);

  loadProducts();
  loadOrders(true);
})();
