/* MAJID BIJOUX — منطق الموقع / Logique du site */
(function () {
  'use strict';

  var S = window.SITE, P = window.PRODUCTS, I = window.I18N;
  var CATS = ['rings', 'necklaces', 'bracelets', 'earrings'];
  var CAT_PAGE = { rings: 'rings.html', necklaces: 'necklaces.html', bracelets: 'bracelets.html', earrings: 'earrings.html' };
  var CAT_IMG = { rings: 'img/ring.svg', necklaces: 'img/necklace.svg', bracelets: 'img/bracelet.svg', earrings: 'img/earring.svg' };

  document.documentElement.classList.add('js');

  /* ---------- helpers ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function byId(id) { for (var i = 0; i < P.length; i++) { if (P[i].id === id) return P[i]; } return null; }
  function absUrl(path) { try { return new URL(path, location.href).href; } catch (e) { return path; } }

  /* ---------- stock (null = غير متتبَّع / متوفر دائماً) ---------- */
  function tracked(p) { return p.stock !== null && p.stock !== undefined; }
  function inStock(p) { return !tracked(p) || p.stock > 0; }
  function maxQty(p) { return tracked(p) ? Math.max(0, Math.min(99, p.stock)) : 99; }

  /* ---------- language ---------- */
  var lang = (function () {
    var l = null;
    try { l = localStorage.getItem('mb_lang'); } catch (e) {}
    if (l && I[l]) return l;
    return I[S.defaultLang] ? S.defaultLang : 'ar';
  })();
  function t(k) {
    var d = I[lang];
    if (d && d[k] != null) return d[k];
    return I.ar[k] != null ? I.ar[k] : k;
  }
  function pname(p) { return p.name[lang] || p.name.ar; }
  function pdesc(p) { return (p.desc && (p.desc[lang] || p.desc.ar)) || ''; }
  function catName(c) { return t('nav_' + c); }

  /* ---------- price ---------- */
  function hasPrice(p) { return p.price !== null && p.price !== undefined && p.price !== '' && !isNaN(Number(p.price)); }
  function fmt(n) { try { return Number(n).toLocaleString('fr-FR'); } catch (e) { return String(n); } }
  function money(n) { return fmt(n) + ' ' + (S.currency[lang] || ''); }
  function priceText(p) { return hasPrice(p) ? money(p.price) : t('price_on_request'); }

  /* ---------- WhatsApp / Instagram ---------- */
  function waLink(text) {
    var n = String(S.whatsapp || '').replace(/\D/g, '');
    return 'https://wa.me/' + n + '?text=' + encodeURIComponent(text);
  }

  /* ---------- cart ---------- */
  var memCart = {};
  function readCart() {
    var c = null;
    try { c = JSON.parse(localStorage.getItem('mb_cart') || 'null'); } catch (e) { c = null; }
    if (!c || typeof c !== 'object') c = memCart;
    var out = {};
    Object.keys(c).forEach(function (id) {
      var n = parseInt(c[id], 10), p = byId(id);
      if (p && n > 0 && inStock(p)) out[id] = Math.min(n, maxQty(p));
    });
    return out;
  }
  function writeCart(c) {
    memCart = c;
    try { localStorage.setItem('mb_cart', JSON.stringify(c)); } catch (e) {}
    updateBadge();
  }
  function cartCount() {
    var c = readCart(), n = 0;
    Object.keys(c).forEach(function (id) { n += c[id]; });
    return n;
  }
  function addToCart(id, qty) {
    var p = byId(id);
    if (!p || !inStock(p)) { toast(t('out_of_stock')); return; }
    var c = readCart(), next = (c[id] || 0) + (qty || 1), cap = maxQty(p);
    if (next > cap) { next = cap; toast(t('stock_limit')); } else toast(t('added'));
    c[id] = next;
    writeCart(c);
  }
  function setQty(id, q) {
    var c = readCart(), p = byId(id);
    if (q <= 0 || !p) delete c[id]; else c[id] = Math.min(q, maxQty(p));
    writeCart(c);
  }
  function updateBadge() {
    var b = $('#cartCount');
    if (!b) return;
    var n = cartCount();
    b.textContent = n;
    b.classList.toggle('show', n > 0);
  }

  var toastTimer;
  function toast(msg) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  /* ---------- icons ---------- */
  var ICON = {
    menu: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M3 6h18M3 12h18M3 18h18"/></svg>',
    search: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    bag: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
    wa: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1.2-1.6-2-1-1 .8a4 4 0 0 1-1.7-1.7l.8-1-1-2L9 8.5z"/></svg>',
    ig: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>',
    mark: '<svg viewBox="0 0 40 40" width="32" height="32" fill="none" stroke="#c9a24b" stroke-width="1.8" stroke-linejoin="round"><path d="M20 5l12 11-12 19L8 16z"/><path d="M8 16h24M14 16l6-11 6 11-6 19z"/></svg>'
  };

  /* ---------- chrome (header / footer) ---------- */
  function navLinks() {
    return [
      ['home', 'index.html', t('nav_home')],
      ['all', 'products.html', t('nav_all')],
      ['rings', CAT_PAGE.rings, t('nav_rings')],
      ['necklaces', CAT_PAGE.necklaces, t('nav_necklaces')],
      ['bracelets', CAT_PAGE.bracelets, t('nav_bracelets')],
      ['earrings', CAT_PAGE.earrings, t('nav_earrings')],
      ['about', 'about.html', t('nav_about')],
      ['contact', 'contact.html', t('nav_contact')]
    ];
  }
  function activeKey() {
    var page = document.body.dataset.page, cat = document.body.dataset.cat;
    if (page === 'category') return cat;
    if (page === 'products') return 'all';
    return page;
  }
  function logoHTML() {
    return '<a class="logo" href="index.html" aria-label="MAJID BIJOUX">' + ICON.mark +
      '<span class="logo-text"><b>MAJID</b><i>BIJOUX</i></span></a>';
  }

  function renderChrome() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';

    var open = $('#nav') && $('#nav').classList.contains('open');
    var active = activeKey();
    var links = navLinks().map(function (l) {
      return '<a href="' + l[1] + '"' + (l[0] === active ? ' class="active" aria-current="page"' : '') + '>' + esc(l[2]) + '</a>';
    }).join('');

    $('#site-header').innerHTML =
      '<div class="topbar">' + esc(t('topbar')) + '</div>' +
      '<div class="nav-bar"><div class="container nav-wrap">' +
        '<button class="icon-btn menu-btn" id="menuBtn" aria-label="' + esc(t('menu')) + '" aria-expanded="' + (open ? 'true' : 'false') + '" aria-controls="nav">' + ICON.menu + '</button>' +
        logoHTML() +
        '<nav class="nav' + (open ? ' open' : '') + '" id="nav" aria-label="' + esc(t('menu')) + '">' + links + '</nav>' +
        '<div class="actions">' +
          '<button class="lang-btn" id="langBtn" type="button">' + esc(t('lang_btn')) + '</button>' +
          '<button class="icon-btn" id="searchBtn" type="button" aria-label="' + esc(t('search')) + '">' + ICON.search + '</button>' +
          '<a class="icon-btn cart-btn" href="cart.html" aria-label="' + esc(t('cart')) + '">' + ICON.bag + '<span class="badge" id="cartCount">0</span></a>' +
        '</div>' +
      '</div></div>' +
      '<div class="search-panel" id="searchPanel" hidden><div class="container">' +
        '<input id="searchInput" type="search" autocomplete="off" placeholder="' + esc(t('search_ph')) + '" aria-label="' + esc(t('search')) + '">' +
        '<div id="searchResults" class="search-results"></div>' +
      '</div></div>';

    var contact = '';
    if (S.phone) contact += '<li><a href="tel:' + esc(String(S.phone).replace(/\s/g, '')) + '" dir="ltr">' + esc(S.phone) + '</a></li>';
    if (S.email) contact += '<li><a href="mailto:' + esc(S.email) + '">' + esc(S.email) + '</a></li>';

    $('#site-footer').innerHTML =
      '<div class="container footer-grid">' +
        '<div class="f-brand">' + logoHTML() + '<p>' + esc(t('footer_tag')) + '</p></div>' +
        '<div><h4>' + esc(t('footer_links')) + '</h4><ul>' +
          navLinks().filter(function (l) { return ['all', 'about', 'contact', 'cart'].indexOf(l[0]) > -1; }).map(function (l) {
            return '<li><a href="' + l[1] + '">' + esc(l[2]) + '</a></li>';
          }).join('') +
          '<li><a href="cart.html">' + esc(t('cart')) + '</a></li>' +
          '<li><a href="/admin/" rel="nofollow">' + esc(t('admin')) + '</a></li>' +
        '</ul></div>' +
        '<div><h4>' + esc(t('footer_follow')) + '</h4><ul>' +
          '<li><a href="' + esc(S.instagram) + '" target="_blank" rel="noopener">Instagram ' + esc(S.instagramHandle) + '</a></li>' +
          '<li><a href="' + esc(waLink(t('msg_general'))) + '" target="_blank" rel="noopener">WhatsApp</a></li>' +
          contact +
        '</ul></div>' +
      '</div>' +
      '<div class="copy">© ' + new Date().getFullYear() + ' MAJID BIJOUX · ' + esc(t('rights')) + '</div>' +
      '<a class="fab" href="' + esc(waLink(t('msg_general'))) + '" target="_blank" rel="noopener" aria-label="WhatsApp">' + ICON.wa + '</a>';

    updateBadge();
  }

  function applyStatic() {
    $$('[data-i18n]').forEach(function (el) { el.innerHTML = t(el.getAttribute('data-i18n')); });
    $$('[data-i18n-ph]').forEach(function (el) { el.setAttribute('placeholder', t(el.getAttribute('data-i18n-ph'))); });
    $$('[data-ig]').forEach(function (el) { el.href = S.instagram; el.target = '_blank'; el.rel = 'noopener'; });
    $$('[data-wa]').forEach(function (el) { el.href = waLink(t('msg_general')); el.target = '_blank'; el.rel = 'noopener'; });
    var md = $('meta[name="description"]');
    if (md) md.setAttribute('content', t('meta_desc'));
  }

  /* ---------- product card ---------- */
  function card(p) {
    var url = 'product.html?id=' + encodeURIComponent(p.id);
    return '<article class="card reveal">' +
      '<a class="card-img" href="' + url + '"><img src="' + esc(p.img) + '" alt="' + esc(pname(p)) + '" loading="lazy" width="800" height="800"></a>' +
      '<div class="card-body">' +
        '<span class="card-cat">' + esc(catName(p.cat)) + '</span>' +
        '<h3><a href="' + url + '">' + esc(pname(p)) + '</a></h3>' +
        '<p class="price' + (hasPrice(p) ? '' : ' on-request') + '">' + esc(priceText(p)) + '</p>' +
        (inStock(p)
          ? '<button class="btn btn-sm btn-ghost" type="button" data-add="' + esc(p.id) + '">' + esc(t('add_cart')) + '</button>'
          : '<button class="btn btn-sm btn-ghost" type="button" disabled>' + esc(t('out_of_stock')) + '</button>') +
      '</div></article>';
  }
  function grid(list) { return list.map(card).join(''); }

  /* ---------- search ---------- */
  function norm(s) {
    return String(s || '').toLowerCase().normalize('NFD')
      .replace(/[̀-ًͯ-ٰٟ]/g, '')
      .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
  }
  function searchProducts(q) {
    var words = norm(q).trim().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return P.filter(function (p) {
      var hay = norm([p.name.ar, p.name.fr, I.ar['nav_' + p.cat], I.fr['nav_' + p.cat], p.id].join(' '));
      return words.every(function (w) { return hay.indexOf(w) > -1; });
    });
  }
  function renderSearchResults() {
    var input = $('#searchInput'), box = $('#searchResults');
    if (!input || !box) return;
    var q = input.value;
    if (!q.trim()) { box.innerHTML = ''; return; }
    var res = searchProducts(q);
    if (!res.length) { box.innerHTML = '<p class="sr-none">' + esc(t('search_none')) + '</p>'; return; }
    box.innerHTML = res.slice(0, 6).map(function (p) {
      return '<a class="sr-item" href="product.html?id=' + encodeURIComponent(p.id) + '">' +
        '<img src="' + esc(p.img) + '" alt="" width="52" height="52"><span><b>' + esc(pname(p)) + '</b><small>' + esc(priceText(p)) + '</small></span></a>';
    }).join('') + '<a class="sr-all" href="products.html?q=' + encodeURIComponent(q) + '">' + esc(t('search_all')) + ' (' + res.length + ')</a>';
  }
  function toggleSearch(force) {
    var panel = $('#searchPanel');
    if (!panel) return;
    var show = typeof force === 'boolean' ? force : panel.hasAttribute('hidden');
    if (show) { panel.removeAttribute('hidden'); var i = $('#searchInput'); if (i) i.focus(); }
    else panel.setAttribute('hidden', '');
  }

  /* ---------- pages ---------- */
  function featured() {
    var out = [];
    for (var i = 0; i < 2; i++) CATS.forEach(function (c) {
      var l = P.filter(function (p) { return p.cat === c; });
      if (l[i]) out.push(l[i]);
    });
    return out;
  }

  function pageHome() {
    $('#catGrid').innerHTML = CATS.map(function (c) {
      return '<a class="cat-tile reveal" href="' + CAT_PAGE[c] + '"><img src="' + CAT_IMG[c] + '" alt="" loading="lazy" width="800" height="800">' +
        '<span class="cat-label"><em>' + esc(t('discover')) + '</em><strong>' + esc(catName(c)) + '</strong></span></a>';
    }).join('');
    $('#featuredGrid').innerHTML = grid(featured());
  }

  var filterCat = 'all';
  function pageProducts() {
    var params = new URLSearchParams(location.search);
    var q = params.get('q') || '';
    var c = params.get('c');
    if (c && CATS.indexOf(c) > -1 && filterCat === 'all' && !pageProducts._init) filterCat = c;
    pageProducts._init = true;

    var chips = ['all'].concat(CATS).map(function (k) {
      return '<button type="button" class="chip' + (k === filterCat ? ' on' : '') + '" data-filter="' + k + '">' + esc(k === 'all' ? t('cat_all') : catName(k)) + '</button>';
    }).join('');
    $('#filters').innerHTML = chips;

    var list = q ? searchProducts(q) : P.slice();
    if (filterCat !== 'all') list = list.filter(function (p) { return p.cat === filterCat; });

    var info = '';
    if (q) info = '<span>' + esc(t('results_for')) + ' «' + esc(q) + '»</span> <a href="products.html" class="link-gold">' + esc(t('clear')) + '</a> · ';
    $('#resultInfo').innerHTML = info + list.length + ' ' + esc(t('items'));
    $('#productGrid').innerHTML = list.length ? grid(list) : '<p class="empty">' + esc(t('no_products')) + '</p>';
  }

  function pageCategory() {
    var cat = document.body.dataset.cat;
    $('#catTitle').textContent = catName(cat);
    $('#productGrid').innerHTML = grid(P.filter(function (p) { return p.cat === cat; }));
  }

  var pQty = 1;
  function productWaHref(p) {
    var line = pname(p) + (pQty > 1 ? ' × ' + pQty : '') + (hasPrice(p) ? ' — ' + priceText(p) : '');
    return waLink(t('msg_prod') + '\n' + line + '\n' + absUrl('product.html?id=' + encodeURIComponent(p.id)));
  }
  function pageProduct() {
    var id = new URLSearchParams(location.search).get('id');
    var p = id && byId(id);
    var view = $('#productView'), rel = $('#relatedSec');
    if (!p) {
      view.innerHTML = '<div class="not-found"><p>' + esc(t('not_found')) + '</p><a class="btn btn-gold" href="products.html">' + esc(t('to_shop')) + '</a></div>';
      rel.hidden = true;
      return;
    }
    view.innerHTML =
      '<div class="product-layout">' +
        '<div class="product-media"><img src="' + esc(p.img) + '" alt="' + esc(pname(p)) + '" width="800" height="800"></div>' +
        '<div class="product-info">' +
          '<nav class="crumbs" aria-label="breadcrumb"><a href="index.html">' + esc(t('back_home')) + '</a><span>/</span><a href="' + CAT_PAGE[p.cat] + '">' + esc(catName(p.cat)) + '</a></nav>' +
          '<h1>' + esc(pname(p)) + '</h1>' +
          '<p class="price big' + (hasPrice(p) ? '' : ' on-request') + '">' + esc(priceText(p)) + '</p>' +
          (hasPrice(p) ? '' : '<p class="muted">' + esc(t('price_note')) + '</p>') +
          '<p class="desc">' + esc(pdesc(p)) + '</p>' +
          (!inStock(p) ? '<p class="stock-note out">' + esc(t('out_of_stock')) + '</p>'
            : (tracked(p) && p.stock <= 5 ? '<p class="stock-note low">' + esc(t('only_left').replace('{n}', p.stock)) + '</p>' : '')) +
          (inStock(p)
            ? '<div class="qty-row"><span>' + esc(t('qty')) + '</span>' +
              '<div class="stepper"><button type="button" data-pq="-1" aria-label="-">−</button><output id="pQtyVal">' + pQty + '</output><button type="button" data-pq="1" aria-label="+">+</button></div></div>'
            : '') +
          '<div class="cta">' +
            (inStock(p)
              ? '<button class="btn btn-gold" type="button" id="addBig" data-id="' + esc(p.id) + '">' + esc(t('add_cart')) + '</button>'
              : '<button class="btn btn-gold" type="button" disabled>' + esc(t('out_of_stock')) + '</button>') +
            '<a class="btn btn-dark" id="waBig" target="_blank" rel="noopener" href="' + esc(productWaHref(p)) + '">' + esc(t('order_wa')) + '</a>' +
            '<a class="btn btn-ghost" target="_blank" rel="noopener" href="' + esc(S.instagram) + '">' + ICON.ig + ' ' + esc(t('ig_btn')) + '</a>' +
          '</div>' +
          '<ul class="meta"><li><span>' + esc(t('category')) + '</span><a href="' + CAT_PAGE[p.cat] + '">' + esc(catName(p.cat)) + '</a></li></ul>' +
        '</div>' +
      '</div>';
    var related = P.filter(function (x) { return x.cat === p.cat && x.id !== p.id; }).slice(0, 4);
    if (related.length) { rel.hidden = false; $('#relatedGrid').innerHTML = grid(related); } else { rel.hidden = true; }
    pageProduct.current = p;
  }

  function cartMessage(code) {
    var c = readCart(), ids = Object.keys(c), total = 0, allPriced = true, lines = [];
    ids.forEach(function (id, i) {
      var p = byId(id), q = c[id];
      if (hasPrice(p)) total += Number(p.price) * q; else allPriced = false;
      lines.push((i + 1) + '. ' + pname(p) + ' × ' + q + (hasPrice(p) ? ' — ' + money(Number(p.price) * q) : '') + '\n   ' + absUrl('product.html?id=' + encodeURIComponent(id)));
    });
    var msg = t('msg_order') + (code ? '\n' + t('order_code') + ': ' + code : '') + '\n\n' + lines.join('\n');
    if (allPriced && ids.length) msg += '\n\n' + t('msg_total') + ': ' + money(total);
    return msg + '\n\n' + t('msg_thanks');
  }

  /* ---------- إرسال الطلب إلى قاعدة البيانات ---------- */
  var draft = { name: '', phone: '', address: '', note: '' };
  var lastOrder = null;   // { code, waText } بعد نجاح الطلب

  function orderDone() {
    var box = $('#cartView');
    box.innerHTML = '<div class="order-done"><div class="dia">◆</div>' +
      '<h2>' + esc(t('order_done_title')) + '</h2>' +
      '<p>' + esc(t('order_done_msg')) + '</p>' +
      '<p class="order-code" dir="ltr">' + esc(lastOrder.code) + '</p>' +
      '<div class="cta">' +
        '<a class="btn btn-gold" target="_blank" rel="noopener" href="' + esc(waLink(lastOrder.waText)) + '">' + esc(t('send_wa_confirm')) + '</a>' +
        '<a class="btn btn-ghost" href="products.html">' + esc(t('cart_continue')) + '</a>' +
      '</div></div>';
  }

  function submitOrder() {
    var btn = $('#ofSubmit'), errBox = $('#ofErr');
    var c = readCart(), ids = Object.keys(c);
    if (!ids.length) return;
    var name = draft.name.trim(), phone = draft.phone.trim();
    errBox.textContent = '';
    if (name.length < 2) { errBox.textContent = t('err_name'); $('#ofName').focus(); return; }
    if (!/^[+\d][\d\s().-]{5,}$/.test(phone)) { errBox.textContent = t('err_phone'); $('#ofPhone').focus(); return; }

    btn.disabled = true;
    btn.textContent = t('order_sending');
    var waText = null;

    fetch('/api/orders', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: name, phone: phone, address: draft.address.trim(), note: draft.note.trim(), lang: lang,
        items: ids.map(function (id) { return { id: id, qty: c[id] }; })
      })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) { return { status: r.status, data: data }; });
    }).then(function (res) {
      if (res.status === 201 && res.data.code) {
        lastOrder = { code: res.data.code, waText: cartMessage(res.data.code) };
        writeCart({});
        draft = { name: '', phone: '', address: '', note: '' };
        orderDone();
        window.scrollTo(0, 0);
        return;
      }
      var map = { insufficient_stock: 'err_stock', product_unavailable: 'err_unavailable', too_many_requests: 'err_many', phone_invalid: 'err_phone', name_required: 'err_name' };
      errBox.textContent = t(map[res.data.error] || 'err_generic');
      btn.disabled = false;
      btn.textContent = t('place_order');
      if (res.data.error === 'insufficient_stock' || res.data.error === 'product_unavailable') {
        loadProducts().then(function () { pageCart(); var e2 = $('#ofErr'); if (e2) e2.textContent = t(map[res.data.error]); updateBadge(); });
      }
    }).catch(function () {
      // تعذّر الوصول إلى الخادم: نعرض بديل واتساب حتى لا يضيع الطلب
      waText = cartMessage();
      errBox.innerHTML = esc(t('err_network')) + ' <a class="link-gold" target="_blank" rel="noopener" href="' + esc(waLink(waText)) + '">' + esc(t('cart_checkout')) + '</a>';
      btn.disabled = false;
      btn.textContent = t('place_order');
    });
  }

  function pageCart() {
    var c = readCart(), ids = Object.keys(c), box = $('#cartView');
    if (!ids.length) {
      if (lastOrder) { orderDone(); return; }
      box.innerHTML = '<div class="cart-empty"><p>' + esc(t('cart_empty')) + '</p><a class="btn btn-gold" href="products.html">' + esc(t('cart_continue')) + '</a></div>';
      return;
    }
    var total = 0, allPriced = true;
    var rows = ids.map(function (id) {
      var p = byId(id), q = c[id];
      if (hasPrice(p)) total += Number(p.price) * q; else allPriced = false;
      return '<div class="cart-row">' +
        '<a class="cr-img" href="product.html?id=' + encodeURIComponent(id) + '"><img src="' + esc(p.img) + '" alt="" width="90" height="90"></a>' +
        '<div class="cr-info"><a href="product.html?id=' + encodeURIComponent(id) + '"><b>' + esc(pname(p)) + '</b></a><small>' + esc(catName(p.cat)) + '</small><span class="price' + (hasPrice(p) ? '' : ' on-request') + '">' + esc(priceText(p)) + '</span></div>' +
        '<div class="cr-actions"><div class="stepper"><button type="button" data-cq="' + esc(id) + '" data-d="-1" aria-label="-">−</button><output>' + q + '</output><button type="button" data-cq="' + esc(id) + '" data-d="1" aria-label="+">+</button></div>' +
        '<button type="button" class="link-btn" data-rm="' + esc(id) + '">' + esc(t('remove')) + '</button></div></div>';
    }).join('');
    box.innerHTML =
      '<div class="cart-layout"><div class="cart-list">' + rows + '</div>' +
      '<aside class="cart-summary"><div class="sum-row"><span>' + esc(t('cart_total')) + '</span><strong>' + esc(allPriced ? money(total) : t('cart_total_unpriced')) + '</strong></div>' +
      '<p class="muted">' + esc(t('cart_note')) + '</p>' +
      '<form id="orderForm" class="order-form" novalidate>' +
        '<label for="ofName">' + esc(t('f_name')) + ' *</label>' +
        '<input id="ofName" name="name" type="text" maxlength="80" autocomplete="name" value="' + esc(draft.name) + '">' +
        '<label for="ofPhone">' + esc(t('f_phone')) + ' *</label>' +
        '<input id="ofPhone" name="phone" type="tel" dir="ltr" maxlength="30" autocomplete="tel" inputmode="tel" value="' + esc(draft.phone) + '">' +
        '<label for="ofAddr">' + esc(t('f_address')) + '</label>' +
        '<input id="ofAddr" name="address" type="text" maxlength="250" autocomplete="street-address" value="' + esc(draft.address) + '">' +
        '<label for="ofNote">' + esc(t('f_note')) + '</label>' +
        '<textarea id="ofNote" name="note" rows="2" maxlength="500">' + esc(draft.note) + '</textarea>' +
        '<p class="form-err" id="ofErr" role="alert"></p>' +
        '<button class="btn btn-gold block" type="submit" id="ofSubmit">' + esc(t('place_order')) + '</button>' +
      '</form>' +
      '<a class="btn btn-ghost block" href="products.html">' + esc(t('cart_continue')) + '</a>' +
      '<button class="link-btn" type="button" id="clearCart">' + esc(t('cart_clear')) + '</button></aside></div>';
  }

  function pageContact() {
    var cards = '';
    cards += '<a class="c-card" target="_blank" rel="noopener" href="' + esc(waLink(t('msg_general'))) + '">' + ICON.wa + '<h3>' + esc(t('contact_wa')) + '</h3><p>' + esc(t('contact_wa_d')) + '</p></a>';
    cards += '<a class="c-card" target="_blank" rel="noopener" href="' + esc(S.instagram) + '">' + ICON.ig + '<h3>' + esc(t('contact_ig')) + '</h3><p>' + esc(S.instagramHandle) + ' — ' + esc(t('contact_ig_d')) + '</p></a>';
    if (S.phone) cards += '<a class="c-card" href="tel:' + esc(String(S.phone).replace(/\s/g, '')) + '"><h3>' + esc(t('contact_phone')) + '</h3><p dir="ltr">' + esc(S.phone) + '</p></a>';
    if (S.email) cards += '<a class="c-card" href="mailto:' + esc(S.email) + '"><h3>' + esc(t('contact_email')) + '</h3><p>' + esc(S.email) + '</p></a>';
    var addr = S.address && (S.address[lang] || S.address.ar);
    if (addr) cards += '<div class="c-card"><h3>' + esc(t('contact_address')) + '</h3><p>' + esc(addr) + '</p></div>';
    $('#contactCards').innerHTML = cards;
  }

  /* ---------- render all ---------- */
  function renderPage() {
    var page = document.body.dataset.page;
    if (page === 'home') pageHome();
    else if (page === 'products') pageProducts();
    else if (page === 'category') pageCategory();
    else if (page === 'product') pageProduct();
    else if (page === 'cart') pageCart();
    else if (page === 'contact') pageContact();
  }
  function setTitle() {
    var page = document.body.dataset.page, key = page;
    if (page === 'category') key = document.body.dataset.cat;
    else if (page === 'products') key = 'all';
    if (page === 'product') {
      var p = pageProduct.current;
      document.title = (p ? pname(p) : t('title_all').split('|')[0].trim()) + ' | MAJID BIJOUX';
    } else document.title = t('title_' + key);
  }
  function observe() {
    var els = $$('.reveal:not(.in)');
    if (!('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('in'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -40px 0px' });
    els.forEach(function (e) { io.observe(e); });
  }
  function renderAll() {
    renderChrome();
    applyStatic();
    renderPage();
    setTitle();
    observe();
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var el;
    if ((el = e.target.closest('#langBtn'))) {
      lang = lang === 'ar' ? 'fr' : 'ar';
      try { localStorage.setItem('mb_lang', lang); } catch (err) {}
      renderAll();
      return;
    }
    if (e.target.closest('#menuBtn')) {
      var nav = $('#nav'), open = nav.classList.toggle('open');
      $('#menuBtn').setAttribute('aria-expanded', open ? 'true' : 'false');
      return;
    }
    if (e.target.closest('#searchBtn')) { toggleSearch(); return; }
    if ((el = e.target.closest('[data-add]'))) { addToCart(el.getAttribute('data-add'), 1); return; }
    if ((el = e.target.closest('#addBig'))) { addToCart(el.getAttribute('data-id'), pQty); return; }
    if ((el = e.target.closest('[data-pq]'))) {
      var cap = pageProduct.current ? Math.max(1, maxQty(pageProduct.current)) : 99;
      var want = pQty + parseInt(el.getAttribute('data-pq'), 10);
      if (want > cap) toast(t('stock_limit'));
      pQty = Math.max(1, Math.min(cap, want));
      var out = $('#pQtyVal'); if (out) out.textContent = pQty;
      var wa = $('#waBig'); if (wa && pageProduct.current) wa.href = productWaHref(pageProduct.current);
      return;
    }
    if ((el = e.target.closest('[data-cq]'))) {
      var id = el.getAttribute('data-cq'), c = readCart();
      setQty(id, (c[id] || 0) + parseInt(el.getAttribute('data-d'), 10));
      pageCart();
      return;
    }
    if ((el = e.target.closest('[data-rm]'))) { setQty(el.getAttribute('data-rm'), 0); pageCart(); return; }
    if (e.target.closest('#clearCart')) { writeCart({}); pageCart(); return; }
    if ((el = e.target.closest('[data-filter]'))) { filterCat = el.getAttribute('data-filter'); pageProducts(); observe(); return; }
    if (e.target.closest('.nav a')) { var n = $('#nav'); if (n) n.classList.remove('open'); }
    var panel = $('#searchPanel');
    if (panel && !panel.hasAttribute('hidden') && !e.target.closest('#searchPanel')) toggleSearch(false);
  });
  document.addEventListener('input', function (e) {
    var id = e.target && e.target.id;
    if (id === 'searchInput') renderSearchResults();
    else if (id === 'ofName') draft.name = e.target.value;
    else if (id === 'ofPhone') draft.phone = e.target.value;
    else if (id === 'ofAddr') draft.address = e.target.value;
    else if (id === 'ofNote') draft.note = e.target.value;
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') toggleSearch(false);
    if (e.key === 'Enter' && e.target && e.target.id === 'searchInput') {
      var q = e.target.value.trim();
      if (q) location.href = 'products.html?q=' + encodeURIComponent(q);
    }
  });
  document.addEventListener('submit', function (e) {
    if (e.target && e.target.id === 'orderForm') { e.preventDefault(); submitOrder(); return; }
    if (e.target && e.target.id === 'contactForm') {
      e.preventDefault();
      var name = $('#cfName').value.trim(), msg = $('#cfMsg').value.trim();
      var text = (name ? t('msg_contact_name') + ': ' + name + '\n' : '') + msg;
      window.open(waLink(text || t('msg_general')), '_blank', 'noopener');
    }
  });
  window.addEventListener('storage', updateBadge);

  /* ---------- تحميل المنتجات من قاعدة البيانات (D1) ----------
     إذا تعذّر الوصول إلى الواجهة (مثلاً فتح الملفات محلياً) يستعمل الموقع
     القائمة الاحتياطية الموجودة في js/products.js فيبقى الموقع يعمل دائماً. */
  function loadProducts() {
    if (!window.fetch || location.protocol === 'file:') return Promise.resolve(false);
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 6000) : null;
    return fetch('/api/products', { headers: { accept: 'application/json' }, signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); })
      .then(function (list) {
        if (!Array.isArray(list)) throw new Error('bad');
        P.length = 0;
        list.forEach(function (x) { P.push(x); });
        return true;
      })
      .catch(function () { return false; })
      .then(function (v) { if (timer) clearTimeout(timer); return v; });
  }

  renderChrome();
  applyStatic();
  loadProducts().then(function () {
    renderPage();
    setTitle();
    observe();
    updateBadge();
  });
})();
