/* ==========================================================
   MAJID BIJOUX — قائمة المنتجات / Liste des produits

   المنتجات الحالية هي نماذج مؤقتة (أسماء وصور تجريبية، بدون أسعار).
   لإضافة منتج حقيقي أضف سطراً بهذا الشكل داخل المصفوفة:

   {
     id: "ring-gold-01",              // معرّف فريد بالإنجليزية بدون مسافات
     cat: "rings",                    // rings | necklaces | bracelets | earrings
     name: { ar: "اسم المنتج", fr: "Nom du produit" },
     desc: { ar: "وصف المنتج", fr: "Description du produit" },
     price: 12000,                    // رقم، أو null ليظهر "السعر عند الطلب"
     img: "img/ring-gold-01.jpg"      // ضع الصورة في مجلد img
   }
   ========================================================== */
window.PRODUCTS = (function () {
  var meta = {
    rings:     { ar: "خاتم",   fr: "Bague",   img: "img/ring.svg" },
    necklaces: { ar: "قلادة",  fr: "Collier", img: "img/necklace.svg" },
    bracelets: { ar: "سوار",   fr: "Bracelet", img: "img/bracelet.svg" },
    earrings:  { ar: "قرط",    fr: "Boucles d'oreilles", img: "img/earring.svg" }
  };
  var slug = { rings: "ring", necklaces: "necklace", bracelets: "bracelet", earrings: "earring" };
  var desc = {
    ar: "تصميم أنيق من مجموعة MAJID BIJOUX. للاستفسار عن المواصفات والمقاسات والتوفر، تواصلوا معنا عبر واتساب أو Instagram.",
    fr: "Un modèle élégant de la collection MAJID BIJOUX. Pour toute question sur les caractéristiques, les tailles et la disponibilité, contactez-nous sur WhatsApp ou Instagram."
  };
  var list = [];
  Object.keys(meta).forEach(function (cat) {
    for (var i = 1; i <= 3; i++) {
      var n = (i < 10 ? "0" : "") + i;
      list.push({
        id: slug[cat] + "-" + n,
        cat: cat,
        name: { ar: meta[cat].ar + " — موديل " + n, fr: meta[cat].fr + " — Modèle " + n },
        desc: desc,
        price: null,
        img: meta[cat].img
      });
    }
  });
  return list;
})();
