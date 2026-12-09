'use strict';
/* ============================================================
   سند — المنطق
   الجزء الأول: منطق نقي (قابل للاختبار بدون DOM)
   الجزء الثاني: الواجهة
   ============================================================ */

const Logic = (() => {
  /* ---------- أدوات ---------- */
  const norm = (s) => String(s || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/\s+/g, ' ')
    .trim();

  /* ---------- قاموس الإشارات ---------- */
  // key = نمط الأصابع (إبهام، سبابة، وسطى، بنصر، خنصر) | اتجاه اليد (u لأعلى، d لأسفل، s جانبًا).
  // بدون |اتجاه = أي اتجاه. P111 = دائرة بالإبهام والسبابة مع فرد الأصابع الثلاث الأخرى.
  // العناصر التي key فيها null عبارات جاهزة تُضاف بالضغط على البطاقة فقط (بدون كاميرا).
  const SIGN_CATS = {
    cam: 'بالكاميرا', emergency: 'طوارئ وصحة', daily: 'احتياجات يومية', polite: 'تحية ومجاملة',
    talk: 'تواصل وأسئلة', go: 'أماكن ومواصلات', money: 'مال وتسوق',
  };
  // [المعرّف، المفتاح، الكلمة، الأيقونة، الفئة، طريقة الإشارة]
  const SIGNS = [
    ['hello', '11111', 'مرحباً', '✋', 'polite', 'افتح كفك بالكامل وأصابعك مفرودة'],
    ['bye', '11111|s', 'مع السلامة', '👋', 'polite', 'افتح كفك وأمِلْه للجانب كأنك تلوّح'],
    ['thanks', '10000', 'شكراً', '👍', 'polite', 'ارفع إبهامك فقط'],
    ['peace', '01100', 'سلام', '✌️', 'polite', 'ارفع السبابة والوسطى على شكل V'],
    ['love', '11001', 'أحبك', '🤟', 'polite', 'افرد الإبهام والسبابة والخنصر'],
    ['wait', '01000', 'لحظة من فضلك', '☝️', 'polite', 'ارفع السبابة فقط'],
    [null, null, 'من فضلك', '🙏', 'polite', ''],
    [null, null, 'آسف', '🙇', 'polite', ''],
    [null, null, 'عفواً', '🤝', 'polite', ''],
    [null, null, 'صباح الخير', '☀️', 'polite', ''],
    [null, null, 'مساء الخير', '🌙', 'polite', ''],
    ['yes', '00000', 'نعم', '✊', 'talk', 'اقبض يدك قبضة مغلقة'],
    ['no', '10000|d', 'لا', '👎', 'talk', 'اقبض يدك وأشِر بإبهامك لأسفل'],
    ['fine', '10000|s', 'أنا بخير', '🙂', 'talk', 'أمِلْ إبهامك للجانب'],
    ['ok', 'P111', 'تمام', '👌', 'talk', 'اجمع الإبهام والسبابة في دائرة وافرد باقي الأصابع'],
    ['calm', '11111|d', 'اهدأ من فضلك', '🤚', 'talk', 'افتح كفك وأنزلها لأسفل'],
    ['call', '10001', 'اتصل بي', '🤙', 'talk', 'افرد الإبهام والخنصر فقط'],
    [null, null, 'أنا أصم ولا أسمع', '🧏', 'talk', ''],
    [null, null, 'تحدّث ببطء من فضلك', '🐢', 'talk', ''],
    [null, null, 'أعد من فضلك', '🔁', 'talk', ''],
    [null, null, 'لا أفهم', '❓', 'talk', ''],
    [null, null, 'اكتب لي من فضلك', '📝', 'talk', ''],
    [null, null, 'هل تعرف لغة الإشارة؟', '💬', 'talk', ''],
    ['help', '01110', 'أحتاج مساعدة', '🆘', 'emergency', 'ارفع السبابة والوسطى والبنصر'],
    [null, null, 'أحتاج إسعافاً', '🚑', 'emergency', ''],
    [null, null, 'اتصل بالشرطة', '🚓', 'emergency', ''],
    [null, null, 'هناك حريق', '🔥', 'emergency', ''],
    [null, null, 'أنا في خطر', '⚠️', 'emergency', ''],
    [null, null, 'أحتاج طبيباً', '👨‍⚕️', 'emergency', ''],
    [null, null, 'أشعر بألم', '🤕', 'emergency', ''],
    [null, null, 'أحتاج دواءً', '💊', 'emergency', ''],
    [null, null, 'عندي حساسية', '🤧', 'emergency', ''],
    [null, null, 'أنا تائه', '🧭', 'emergency', ''],
    ['water', '10001|s', 'أريد ماءً', '💧', 'daily', 'أمِلْ الإبهام والخنصر كأنك تشرب'],
    ['food', '11100', 'أريد طعاماً', '🍽️', 'daily', 'افرد الإبهام والسبابة والوسطى'],
    ['toilet', '00001', 'دورة المياه', '🚻', 'daily', 'ارفع الخنصر فقط'],
    [null, null, 'أنا متعب', '😴', 'daily', ''],
    [null, null, 'الجو حار جداً', '🥵', 'daily', ''],
    [null, null, 'أحتاج مكاناً للجلوس', '💺', 'daily', ''],
    [null, null, 'أحتاج شاحن هاتف', '🔋', 'daily', ''],
    [null, null, 'هل يوجد واي فاي؟', '📶', 'daily', ''],
    ['here', '01000|d', 'هنا', '👇', 'go', 'أشِر بالسبابة إلى أسفل'],
    ['there', '01000|s', 'هناك', '👉', 'go', 'أشِر بالسبابة إلى الجانب'],
    [null, null, 'أين المستشفى؟', '🏥', 'go', ''],
    [null, null, 'أين الصيدلية؟', '⚕️', 'go', ''],
    [null, null, 'أين المحطة؟', '🚉', 'go', ''],
    [null, null, 'أريد سيارة أجرة', '🚕', 'go', ''],
    [null, null, 'أريد الذهاب إلى هنا', '📍', 'go', ''],
    [null, null, 'كم السعر؟', '💰', 'money', ''],
    [null, null, 'هذا غالٍ', '💸', 'money', ''],
    [null, null, 'أريد الدفع بالبطاقة', '💳', 'money', ''],
    [null, null, 'أريد إيصالاً', '🧾', 'money', ''],
    [null, null, 'أين الصراف الآلي؟', '🏧', 'money', ''],
    ['thanks2', '11111+11111', 'شكراً جزيلاً', '🙏', 'polite', 'افرد كلتا يديك مفتوحتين أمام الكاميرا'],
    ['great', '10000+10000', 'ممتاز', '👏', 'talk', 'ارفع إبهامي اليدين معاً'],
    ['emerg', '00000+00000', 'حالة طارئة', '🚨', 'emergency', 'اقبض كلتا يديك قبضتين مغلقتين'],
  ].map(([id, key, word, emoji, cat, how], i) => ({ id: id || 'c' + i, key, word, emoji, cat, how }));

  /* تحويل معالم اليد (21 نقطة من MediaPipe) إلى مفتاح: نمط الأصابع + اتجاه اليد */
  function handKey(lm) {
    if (!lm || lm.length < 21) return null;
    const d = (a, b) => Math.hypot(lm[a].x - lm[b].x, lm[a].y - lm[b].y);
    const palm = d(0, 9);
    if (!palm || palm < 0.05) return null; // اليد بعيدة أو غير واضحة
    const ext = (tip, pip) => d(tip, 0) > d(pip, 0) * 1.15;
    const f = [d(4, 5) > palm * 0.6, ext(8, 6), ext(12, 10), ext(16, 14), ext(20, 18)];
    const dx = lm[9].x - lm[0].x, dy = lm[9].y - lm[0].y;
    const dir = Math.abs(dy) >= Math.abs(dx) * 0.9 ? (dy < 0 ? 'u' : 'd') : 's';
    if (d(4, 8) < palm * 0.3 && f[2] && f[3] && f[4]) return 'P111|' + dir;
    return f.map((b) => (b ? '1' : '0')).join('') + '|' + dir;
  }
  const signFor2 = (k1, k2) => (k1 && k2 ? SIGNS.find((s) => s.key === [k1.split('|')[0], k2.split('|')[0]].sort().join('+')) || null : null);
  /* بصمة اليد: 20 نقطة بالنسبة للمعصم ومقسومة على حجم الكف (لتدريب إشارات شخصية) */
  function handVec(lm) {
    if (!lm || lm.length < 21) return null;
    const palm = Math.hypot(lm[9].x - lm[0].x, lm[9].y - lm[0].y);
    if (!palm || palm < 0.05) return null;
    const v = [];
    for (let i = 1; i < 21; i++) v.push((lm[i].x - lm[0].x) / palm, (lm[i].y - lm[0].y) / palm);
    return v;
  }
  function vecDist(a, b) {
    let s = 0;
    for (let i = 0; i < a.length; i += 2) s += Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1]);
    return s / (a.length / 2);
  }
  const signFor = (k) => (!k ? null : SIGNS.find((s) => s.key === k) || SIGNS.find((s) => s.key === k.split('|')[0]) || null);

  /* ---------- بيانات الفرز ---------- */
  const CATS = {
    paper: { n: 'ورق وكرتون', i: '📄', hex: '#2563eb', bin: 'حاوية الورق' },
    plastic: { n: 'بلاستيك', i: '🧴', hex: '#eab308', bin: 'حاوية البلاستيك' },
    glass: { n: 'زجاج', i: '🍾', hex: '#16a34a', bin: 'حاوية الزجاج' },
    metal: { n: 'معادن', i: '🥫', hex: '#64748b', bin: 'حاوية المعادن' },
    organic: { n: 'عضوية', i: '🍎', hex: '#92400e', bin: 'حاوية العضوي / سماد' },
    ewaste: { n: 'إلكترونيات وبطاريات', i: '🔋', hex: '#dc2626', bin: 'نقطة تجميع خاصة' },
    hazard: { n: 'مواد خطرة', i: '☣️', hex: '#7c3aed', bin: 'نقطة تجميع خاصة' },
    textile: { n: 'ملابس وأقمشة', i: '👕', hex: '#db2777', bin: 'تبرّع / حاوية الملابس' },
    general: { n: 'مخلفات عامة', i: '🗑️', hex: '#374151', bin: 'الحاوية العامة' },
  };

  // [الاسم، الأيقونة، الفئة، طريقة التجهيز والتخلص، فكرة لإعادة الاستخدام]
  const WASTE = [
    ['زجاجة مياه بلاستيك', '🧴', 'plastic', 'أفرغها واشطفها واضغطها ثم أعد الغطاء.', 'أصيص زرع، حصالة، أو منظّم أقلام.'],
    ['كيس بلاستيك', '🛍️', 'plastic', 'اجمعها نظيفة وجافة داخل كيس واحد.', 'أعد استخدامها كأكياس قمامة أو للتسوّق.'],
    ['علبة عصير كرتون', '🧃', 'general', 'يصعب فصل طبقاتها؛ اسأل أقرب مركز تدوير عن استقبالها.', 'اقطعها وصنع منها حافظة أقلام.'],
    ['جريدة أو مجلة', '📰', 'paper', 'احتفظ بها جافة وغير ملوثة بالطعام.', 'ورق تغليف أو تلميع الزجاج.'],
    ['كرتونة', '📦', 'paper', 'افردها وأزل الأشرطة اللاصقة وأبقها جافة.', 'صندوق تخزين أو ألعاب للأطفال.'],
    ['كتب ودفاتر قديمة', '📚', 'paper', 'تبرّع بها أولاً، وإلا ضعها مع الورق.', 'تبرّع للمكتبات والمدارس.'],
    ['كوب ورقي للقهوة', '☕', 'general', 'بطانته البلاستيكية تمنع تدويره غالباً؛ أفرغه وضعه في العام.', 'أصيص لشتلات صغيرة.'],
    ['علبة بيتزا مدهونة بالزيت', '🍕', 'general', 'اقطع الجزء النظيف للورق، والمتّسخ للعام.', 'استخدم الجزء النظيف كأوراق رسم.'],
    ['زجاجة زجاج', '🍾', 'glass', 'اشطفها وانزع الغطاء. لا تحتاج لنزع الملصق.', 'مزهرية أو حامل شمعة أو عبوة عصير منزلي.'],
    ['برطمان مربى', '🫙', 'glass', 'اشطفه ونظّفه جيداً قبل الرمي.', 'تخزين التوابل والحبوب.'],
    ['زجاج مكسور أو مرايا', '🪞', 'general', 'لُفّه بورق سميك واكتب عليه «زجاج مكسور» لحماية عمال النظافة.', 'لا يُنصح بإعادة استخدامه.'],
    ['علبة مشروبات غازية', '🥫', 'metal', 'أفرغها واضغطها لتوفير المساحة.', 'أصيص أو حامل أقلام.'],
    ['علبة معلبات (تونة / فول)', '🥫', 'metal', 'اشطفها وأبقِ الغطاء مثنياً للداخل بحذر.', 'حامل شموع أو أدوات مكتبية.'],
    ['ورق ألومنيوم', '🧻', 'metal', 'نظّفه من الطعام وكوّره في كرة كبيرة.', 'لتنظيف أسطح الشوايات.'],
    ['قشر فاكهة وخضار', '🍌', 'organic', 'اجمعه بعيداً عن البلاستيك؛ مناسب للسماد.', 'سماد طبيعي للنباتات.'],
    ['بقايا طعام', '🍲', 'organic', 'تخلّص من السوائل أولاً ثم ضعها في العضوي.', 'تحويلها لسماد منزلي (كومبوست).'],
    ['بقايا قهوة وشاي', '☕', 'organic', 'مناسبة للعضوي أو للسماد مباشرة.', 'تسميد النباتات وطرد الحشرات.'],
    ['قشر بيض', '🥚', 'organic', 'اسحقه قبل الرمي.', 'مصدر كالسيوم لتربة النباتات.'],
    ['بطارية AA / AAA', '🔋', 'ewaste', 'لا ترمها مع القمامة. اجمعها في علبة واسأل عن مراكز التجميع أو متاجر الإلكترونيات.', 'استخدم بطاريات قابلة للشحن مستقبلاً.'],
    ['موبايل قديم', '📱', 'ewaste', 'امسح بياناتك أولاً ثم سلّمه لمركز تدوير إلكترونيات أو وكيل.', 'تبرّع به أو حوّله لكاميرا مراقبة منزلية.'],
    ['شاحن وكابلات', '🔌', 'ewaste', 'اجمعها وسلّمها مع النفايات الإلكترونية.', 'نظّم بها الأسلاك أو تبرّع بالصالح منها.'],
    ['أجهزة كهربائية صغيرة', '🔧', 'ewaste', 'اسأل عن مراكز إصلاح أو تدوير قبل رميها.', 'قد يمكن إصلاحها أو بيع قطعها.'],
    ['لمبة موفرة (فلورسنت)', '💡', 'hazard', 'تحتوي على الزئبق؛ لا تكسرها وسلّمها لنقطة تجميع.', 'لا يُنصح بإعادة الاستخدام.'],
    ['زيت طعام مستعمل', '🛢️', 'hazard', 'لا تصبّه في المجاري. اجمعه في زجاجة محكمة وسلّمه لجهة تجميع الزيوت.', 'يُحوَّل إلى وقود حيوي عبر الجهات المتخصصة.'],
    ['علبة دهان أو سبراي', '🎨', 'hazard', 'اتركها مغلقة وسلّمها لنقطة تجميع المواد الخطرة.', 'تبرّع بالدهان الزائد لجيرانك.'],
    ['أدوية منتهية', '💊', 'hazard', 'لا ترمها في المرحاض. اسأل الصيدلية عن استقبالها.', 'لا يُنصح بإعادة الاستخدام.'],
    ['ملابس قديمة', '👕', 'textile', 'تبرّع بالصالح منها لجمعية أو أسرة محتاجة.', 'قصّها لقطع تنظيف أو حقائب قماش.'],
    ['حذاء قديم', '👟', 'textile', 'تبرّع به إن كان صالحاً.', 'أصيص زرع مبتكر.'],
    ['حفاضات', '🍼', 'general', 'اربطها في كيس مغلق قبل الرمي.', '—'],
    ['كمامات وقفازات', '😷', 'general', 'اقطع الأربطة واربطها في كيس مغلق.', '—'],
    ['مناديل ورقية مستعملة', '🧻', 'general', 'تُرمى في العامة لأنها ملوثة.', '—'],
    ['كوب فوم (ستايروفوم)', '🥤', 'general', 'غالباً لا يُعاد تدويره؛ قلّل استخدامه واختر بدائل.', 'استبدله بكوب قابل لإعادة الاستخدام.'],
  ].map(([name, emoji, cat, how, reuse]) => ({ name, emoji, cat, how, reuse }));

  function searchWaste(q, cat, tr = (x) => x) {
    const nq = norm(q);
    return WASTE.filter((w) => (cat === 'all' || w.cat === cat) &&
      (!nq || norm(tr(w.name)).includes(nq) || norm(tr(CATS[w.cat].n)).includes(nq) || norm(tr(w.how)).includes(nq)));
  }

  return { norm, SIGNS, signFor, signFor2, handKey, handVec, vecDist, SIGN_CATS, CATS, WASTE, searchWaste };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Logic;

/* ============================================================
   الواجهة
   ============================================================ */
if (typeof document !== 'undefined') {
  (function () {
    const $ = (s, r = document) => r.querySelector(s);
    const $$ = (s, r = document) => [...r.querySelectorAll(s)];
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const store = {
      get(k, d) { try { const v = localStorage.getItem('sanad:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
      set(k, v) { try { localStorage.setItem('sanad:' + k, JSON.stringify(v)); } catch (e) { /* التخزين غير متاح */ } },
    };
    const root = document.documentElement;

    /* ===================== اللغات (i18n) ===================== */
    /* الكود الأصلي يبقى بالعربية، وكل نص يمرّ عبر T() فيُترجم من ملفات lang/*.js. أي نص ناقص يرجع للإنجليزية ثم العربية. */
    const LANG_LIST = [['ar', 'العربية'], ['en', 'English'], ['fr', 'Français'], ['es', 'Español'], ['de', 'Deutsch'], ['tr', 'Türkçe']];
    const LOCALES = { ar: 'ar-EG', en: 'en-US', fr: 'fr-FR', es: 'es-ES', de: 'de-DE', tr: 'tr-TR' };
    const SPEECH = { ar: 'ar-SA', en: 'en-US', fr: 'fr-FR', es: 'es-ES', de: 'de-DE', tr: 'tr-TR' };
    const DICT = window.SANAD_LANGS || {};
    const REV = {};
    Object.keys(DICT.ar || {}).forEach((id) => { REV[DICT.ar[id]] = id; });
    let lang = store.get('prefs', {}).lang;
    if (!LANG_LIST.some(([c]) => c === lang)) lang = 'ar';
    const dirOf = (l) => (l === 'ar' ? 'rtl' : 'ltr');
    function T(s, p) {
      const id = REV[s];
      let r = s;
      if (id !== undefined && lang !== 'ar') r = (DICT[lang] && DICT[lang][id]) || (DICT.en && DICT.en[id]) || s;
      return p ? r.replace(/\{(\w+)\}/g, (m, k) => (k in p ? p[k] : m)) : r;
    }
    /* ترجمة نصوص وسمات الـ HTML الثابتة (النص الأصلي يُحفظ على العقدة للرجوع إليه عند تبديل اللغة) */
    const I_ATTRS = ['placeholder', 'aria-label', 'title', 'data-placeholder', 'content'];
    function translateDom() {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const nodes = [];
      while (w.nextNode()) nodes.push(w.currentNode);
      nodes.forEach((n) => {
        const par = n.parentNode;
        if (!par || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(par.nodeName) || (par.closest && par.closest('[data-i18n-skip]'))) return;
        if (n.__k === undefined) {
          const m = n.nodeValue.match(/^(\s*)([\s\S]*?)(\s*)$/);
          n.__k = REV[m[2]] !== undefined ? m[2] : null;
          n.__w = [m[1], m[3]];
        }
        if (n.__k !== null) n.nodeValue = n.__w[0] + T(n.__k) + n.__w[1];
      });
      document.querySelectorAll('[placeholder],[aria-label],[title],[data-placeholder],meta[name="description"]').forEach((el) => {
        el.__ia = el.__ia || {};
        I_ATTRS.forEach((a) => {
          if (!el.hasAttribute(a) || (a === 'content' && el.nodeName !== 'META')) return;
          if (el.__ia[a] === undefined) el.__ia[a] = REV[el.getAttribute(a)] !== undefined ? el.getAttribute(a) : null;
          if (el.__ia[a] !== null) el.setAttribute(a, T(el.__ia[a]));
        });
      });
    }

    function announce(msg) {
      const el = $('#live');
      el.textContent = '';
      setTimeout(() => { el.textContent = msg; }, 60);
    }
    function toast(msg) {
      const d = document.createElement('div');
      d.className = 'toast';
      d.textContent = msg;
      $('#toasts').appendChild(d);
      setTimeout(() => d.remove(), 3600);
    }
    /* ---- النطق: يُقسَّم النص حسب الخط (عربي / لاتيني) ويُنطق كل جزء بصوت لغته ---- */
    let _voices = [];
    function loadVoices() { try { _voices = speechSynthesis.getVoices() || []; } catch (e) { _voices = []; } }
    if ('speechSynthesis' in window) {
      loadVoices();
      try { speechSynthesis.addEventListener('voiceschanged', loadVoices); } catch (e) { speechSynthesis.onvoiceschanged = loadVoices; }
    }
    function pickVoice(code) {
      if (!_voices.length) loadVoices();
      const c = code.toLowerCase(), base = c.split('-')[0];
      return _voices.find((x) => x.lang && x.lang.toLowerCase().replace('_', '-') === c)
        || _voices.find((x) => x.lang && x.lang.toLowerCase().replace('_', '-').startsWith(base)) || null;
    }
    function speechParts(text) {
      const AR = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
      const parts = [];
      text.split(/(\s+)/).forEach((tok) => {
        if (!tok) return;
        const isAr = AR.test(tok);
        const last = parts[parts.length - 1];
        if (/^\s+$/.test(tok) || !/[\p{L}\p{N}]/u.test(tok)) { if (last) last.t += tok; else parts.push({ ar: false, t: tok }); return; }
        if (last && last.ar === isAr) last.t += tok; else parts.push({ ar: isAr, t: tok });
      });
      return parts.filter((x) => x.t.trim());
    }
    function speak(text) {
      if (!('speechSynthesis' in window)) return false;
      try {
        speechSynthesis.cancel();
        const parts = speechParts(text);
        const hasAr = parts.some((x) => x.ar);
        const arVoice = pickVoice('ar-SA') || pickVoice('ar');
        if (hasAr && !arVoice && _voices.length) toast(T('لا يوجد صوت عربي في جهازك — ثبّت صوت عربي من إعدادات النطق (Text-to-speech)'));
        const run = () => {
          parts.forEach((part) => {
            const u = new SpeechSynthesisUtterance(part.t);
            const code = part.ar ? 'ar-SA' : (lang === 'ar' ? 'en-US' : SPEECH[lang]);
            u.lang = code;
            u.rate = 0.95;
            const v = part.ar ? arVoice : pickVoice(code);
            if (v) { u.voice = v; u.lang = v.lang; }
            speechSynthesis.speak(u);
          });
        };
        setTimeout(run, 60); /* تفادي خلل المتصفح بعد cancel() مباشرة */
        return true;
      } catch (e) { return false; }
    }

    /* ===================== الإعدادات ===================== */
    const prefs = Object.assign({ theme: 'auto', scale: 1, motion: false, voice: true, sound: true }, store.get('prefs', {}), { lang });
    const mqDark = matchMedia('(prefers-color-scheme: dark)');
    const mqMotion = matchMedia('(prefers-reduced-motion: reduce)');

    function applyPrefs() {
      const t = prefs.theme === 'auto' ? (mqDark.matches ? 'dark' : 'light') : prefs.theme;
      root.setAttribute('data-theme', t);
      root.style.setProperty('--fs', prefs.scale);
      root.setAttribute('data-motion', prefs.motion || mqMotion.matches ? 'reduced' : 'full');
      const meta = $('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', t === 'dark' ? '#0a111e' : t === 'contrast' ? '#000000' : '#0a58ca');
      $('#scale-val').textContent = Math.round(prefs.scale * 100) + '%';
      const tt = $('#theme-toggle');
      if (tt) {
        const isDark = t === 'dark';
        tt.setAttribute('aria-pressed', String(isDark));
        tt.setAttribute('aria-label', isDark ? T('العودة إلى الوضع الفاتح') : T('تفعيل الوضع الداكن'));
        tt.title = isDark ? T('الوضع الفاتح') : T('الوضع الداكن');
      }
      $$('input[name="theme"]').forEach((r) => { r.checked = r.value === prefs.theme; });
      $('#t-motion').checked = prefs.motion;
      $('#t-voice').checked = prefs.voice;
      $('#t-sound').checked = prefs.sound;
      store.set('prefs', prefs);
    }
    mqDark.addEventListener && mqDark.addEventListener('change', () => { if (prefs.theme === 'auto') applyPrefs(); });

    const dlg = $('#settings');
    const openDlg = () => { dlg.showModal ? dlg.showModal() : dlg.setAttribute('open', ''); };
    const closeDlg = () => { dlg.close ? dlg.close() : dlg.removeAttribute('open'); };
    $('#open-settings').addEventListener('click', openDlg);
    $('#close-settings').addEventListener('click', closeDlg);
    dlg.addEventListener('click', (e) => { if (e.target === dlg) closeDlg(); });
    $('#theme-toggle').addEventListener('click', () => {
      prefs.theme = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyPrefs();
      announce(prefs.theme === 'dark' ? T('تم تفعيل الوضع الداكن') : T('تم تفعيل الوضع الفاتح'));
    });
    $$('input[name="theme"]').forEach((r) => r.addEventListener('change', () => { prefs.theme = r.value; applyPrefs(); }));
    $('#f-inc').addEventListener('click', () => { prefs.scale = Math.min(1.6, +(prefs.scale + 0.125).toFixed(3)); applyPrefs(); });
    $('#f-dec').addEventListener('click', () => { prefs.scale = Math.max(0.875, +(prefs.scale - 0.125).toFixed(3)); applyPrefs(); });
    $('#f-reset').addEventListener('click', () => { prefs.scale = 1; applyPrefs(); });
    $('#t-motion').addEventListener('change', (e) => { prefs.motion = e.target.checked; applyPrefs(); });
    $('#t-voice').addEventListener('change', (e) => { prefs.voice = e.target.checked; applyPrefs(); });
    $('#t-sound').addEventListener('change', (e) => { prefs.sound = e.target.checked; applyPrefs(); });

    /* ===================== الراوتر ===================== */
    const ROUTES = { home: 'الرئيسية', sign: 'مترجم الإشارة', waste: 'دليل الفرز', meds: 'مواعيد الدواء' };
    let currentRoute = 'home';
    function setTitle() { document.title = (currentRoute === 'home' ? '' : T(ROUTES[currentRoute]) + ' — ') + T('سند — منصة خدمات مجتمعية متاحة للجميع'); }
    let firstRoute = true;
    function route() {
      let r = location.hash.replace(/^#\/?/, '') || 'home';
      if (!ROUTES[r]) r = 'home';
      $$('.view').forEach((v) => {
        const show = v.dataset.route === r;
        v.hidden = !show;
        v.classList.remove('enter');
        if (show) { void v.offsetWidth; v.classList.add('enter'); }
      });
      $$('[data-nav]').forEach((a) => {
        if (a.dataset.nav === r) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      });
      currentRoute = r; setTitle();
      if (r !== 'sign') Sign.stop();
      if (r === 'meds') Meds.render();
      window.scrollTo({ top: 0, behavior: root.getAttribute('data-motion') === 'reduced' ? 'auto' : 'smooth' });
      if (!firstRoute) {
        const h = $('h1', $(`.view[data-route="${r}"]`));
        if (h) h.focus({ preventScroll: true });
        announce(T('تم الانتقال إلى {r}', { r: T(ROUTES[r]) }));
      }
      firstRoute = false;
    }
    window.addEventListener('hashchange', route);

    /* ===================== مترجم الإشارة ===================== */
    const Sign = (() => {
      const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1646424915/';
      const CONN = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
      const HOLD = 14;
      const video = $('#video'), canvas = $('#overlay'), ctx = canvas.getContext('2d');
      const camBox = $('#cam'), statusEl = $('#cam-status'), toggle = $('#cam-toggle');
      const dEmoji = $('#d-emoji'), dWord = $('#d-word'), dFill = $('#d-fill');
      const sentEl = $('#sentence');
      let hands = null, stream = null, running = false, busy = false, raf = 0;
      let cand = null, count = 0, lastWord = null, lastAt = 0;
      let words = [];
      let customs = store.get('customs', []);   // [{id, word, vec|null}]
      let favs = store.get('favs', []);
      let hist = store.get('hist', []);
      let rec = null;                            // تسجيل إشارة شخصية
      const win = [], seen = {};                 // نافذة تصويت لتثبيت التعرف
      const learn = { on: false, target: null, score: 0, lock: false };

      let lastStatus = null;
      const setStatus = (msg, err) => { lastStatus = [msg, !!err]; statusEl.textContent = T(msg); statusEl.classList.toggle('err', !!err); };

      function renderSentence() {
        sentEl.textContent = words.map((x) => T(x)).join(' ');
      }
      function addWord(w, quiet) {
        words.push(w);
        renderSentence();
        sentEl.classList.remove('pop'); void sentEl.offsetWidth; sentEl.classList.add('pop');
        if (!quiet) { announce(T('أُضيفت الكلمة: {w}', { w: T(w) })); if (navigator.vibrate) navigator.vibrate(40); }
      }

      function loadScript(src) {
        return new Promise((res, rej) => {
          if ($(`script[src="${src}"]`)) return res();
          const s = document.createElement('script');
          s.src = src; s.crossOrigin = 'anonymous';
          s.onload = res; s.onerror = () => rej(new Error('load'));
          document.head.appendChild(s);
        });
      }

      async function ensureModel() {
        if (hands) return;
        await loadScript(CDN + 'hands.js');
        if (!window.Hands) throw new Error('nomodel');
        hands = new window.Hands({ locateFile: (f) => CDN + f });
        hands.setOptions({ maxNumHands: 2, modelComplexity: 1, minDetectionConfidence: 0.7, minTrackingConfidence: 0.6 });
        hands.onResults(onResults);
      }

      function resetDetect() {
        cand = null; count = 0; dFill.style.width = '0';
        dEmoji.textContent = '🖐️'; dWord.textContent = running ? T('ضع يدك أمام الكاميرا') : T('الكاميرا متوقفة');
      }

      function onResults(res) {
        if (!running) return;
        if (video.videoWidth && canvas.width !== video.videoWidth) { canvas.width = video.videoWidth; canvas.height = video.videoHeight; }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const hs = (res.multiHandLandmarks || []).slice(0, 2);
        if (!hs.length) { win.length = 0; resetDetect(); return; }

        ctx.lineWidth = Math.max(2, canvas.width / 220);
        ctx.strokeStyle = '#22d3ee';
        hs.forEach((lm) => {
          CONN.forEach(([a, b]) => {
            ctx.beginPath();
            ctx.moveTo(lm[a].x * canvas.width, lm[a].y * canvas.height);
            ctx.lineTo(lm[b].x * canvas.width, lm[b].y * canvas.height);
            ctx.stroke();
          });
          ctx.fillStyle = '#fff';
          lm.forEach((p) => { ctx.beginPath(); ctx.arc(p.x * canvas.width, p.y * canvas.height, Math.max(3, canvas.width / 190), 0, 7); ctx.fill(); });
        });

        const v0 = Logic.handVec(hs[0]);
        if (rec && rec.collecting && v0) rec.frames.push(v0);

        /* الأولوية: إشارة شخصية، ثم إشارة بكلتا اليدين، ثم إشارة يد واحدة */
        let sign = null;
        if (v0 && customs.length) {
          let best = null, bd = 0.3;
          customs.forEach((c) => { if (c.vec) { const d = Logic.vecDist(v0, c.vec); if (d < bd) { bd = d; best = c; } } });
          if (best) sign = { id: best.id, word: best.word, emoji: '⭐' };
        }
        if (!sign && hs.length === 2) sign = Logic.signFor2(Logic.handKey(hs[0]), Logic.handKey(hs[1]));
        if (!sign) sign = Logic.signFor(Logic.handKey(hs[0]));

        /* تصويت على آخر 7 إطارات لتقليل الوميض */
        win.push(sign ? sign.id : null);
        if (win.length > 7) win.shift();
        if (sign) seen[sign.id] = sign;
        const tally = {};
        win.forEach((x) => { if (x) tally[x] = (tally[x] || 0) + 1; });
        const bestId = Object.keys(tally).sort((a, b) => tally[b] - tally[a])[0];
        if (!bestId || tally[bestId] < 5) {
          cand = null; count = 0; dFill.style.width = '0'; dEmoji.textContent = '🖐️';
          dWord.textContent = win.length >= 5 ? T('إشارة غير معروفة') : T('ضع يدك أمام الكاميرا');
          return;
        }
        const st = seen[bestId];
        dEmoji.textContent = st.emoji; dWord.textContent = T(st.word);
        if (cand === st.id) count++; else { cand = st.id; count = 1; }
        dFill.style.width = Math.min(100, (count / HOLD) * 100) + '%';
        if (learn.on) { learnCheck(st); return; }
        if (count >= HOLD) {
          const now = Date.now();
          if (lastWord !== st.id || now - lastAt > 2200) { addWord(st.word); lastWord = st.id; lastAt = now; }
          count = 0;
        }
      }

      /* وضع التعلّم */
      function renderLearn() {
        $('#l-body').hidden = !learn.on;
        $('#l-hint').hidden = learn.on;
        $('#l-toggle').textContent = learn.on ? T('إنهاء التحدي') : T('ابدأ التحدي');
        if (!learn.on || !learn.target) return;
        $('#l-emoji').textContent = learn.target.emoji;
        $('#l-word').textContent = T(learn.target.word);
        $('#l-how').textContent = T(learn.target.how);
        $('#l-score').textContent = T('النقاط: {n}', { n: learn.score });
        $('#l-fb').textContent = ''; $('#l-fb').className = 'l-fb';
      }
      function nextTarget() {
        const pool = Logic.SIGNS.filter((s) => s.key);
        let t;
        do { t = pool[Math.floor(Math.random() * pool.length)]; } while (pool.length > 1 && learn.target && t.id === learn.target.id);
        learn.target = t; learn.lock = false; win.length = 0; count = 0;
        renderLearn();
      }
      function learnCheck(st) {
        if (count < 8 || learn.lock) return;
        const fb = $('#l-fb');
        if (st.id === learn.target.id) {
          learn.score++; learn.lock = true;
          fb.textContent = T('✔ صحيح! أحسنت'); fb.className = 'l-fb ok';
          setTimeout(() => { if (learn.on) nextTarget(); }, 1000);
        } else {
          fb.textContent = T('إشارتك الحالية: {w}. حاول مرة أخرى.', { w: T(st.word) }); fb.className = 'l-fb no';
        }
        $('#l-score').textContent = T('النقاط: {n}', { n: learn.score });
      }

      async function loop() {
        if (!running) return;
        if (video.readyState >= 2 && !busy) {
          busy = true;
          try { await hands.send({ image: video }); } catch (e) { /* تجاهل إطار فاشل */ }
          busy = false;
        }
        raf = requestAnimationFrame(loop);
      }

      async function start() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          setStatus('متصفحك لا يدعم الكاميرا. جرّب متصفحاً حديثاً أو افتح الموقع عبر https أو localhost.', true); return;
        }
        toggle.disabled = true;
        setStatus('جاري تجهيز الكاميرا والنموذج… قد يستغرق ذلك لحظات.');
        try {
          const [s] = await Promise.all([
            navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false }),
            ensureModel(),
          ]);
          stream = s;
        } catch (e) {
          toggle.disabled = false;
          if (e && e.name === 'NotAllowedError') setStatus('تم رفض إذن الكاميرا. اسمح بالوصول من إعدادات المتصفح ثم أعد المحاولة. يمكنك استخدام القاموس بالضغط على البطاقات.', true);
          else if (e && e.name === 'NotFoundError') setStatus('لم يتم العثور على كاميرا في جهازك.', true);
          else if (e && (e.message === 'load' || e.message === 'nomodel')) setStatus('تعذّر تحميل نموذج التعرف. تحقق من اتصالك بالإنترنت ثم أعد المحاولة.', true);
          else setStatus('تعذّر تشغيل الكاميرا. تأكد من أنها غير مستخدمة في تطبيق آخر.', true);
          if (stream) stop();
          return;
        }
        video.srcObject = stream;
        try { await video.play(); } catch (e) { /* قد يبدأ تلقائياً */ }
        running = true;
        camBox.classList.add('on');
        toggle.textContent = T('إيقاف الكاميرا');
        toggle.disabled = false;
        setStatus('الكاميرا تعمل. أظهر إشارة وثبّتها لحظة.');
        announce(T('تم تشغيل الكاميرا'));
        resetDetect();
        loop();
      }

      function stop() {
        running = false;
        cancelAnimationFrame(raf);
        if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
        video.srcObject = null;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        camBox.classList.remove('on');
        toggle.textContent = T('تشغيل الكاميرا');
        toggle.disabled = false;
        if (!statusEl.classList.contains('err')) setStatus('الكاميرا متوقفة.');
        resetDetect();
      }

      toggle.addEventListener('click', () => { statusEl.classList.remove('err'); running ? stop() : start(); });
      document.addEventListener('visibilitychange', () => { if (document.hidden && running) { stop(); toast(T('أُوقفت الكاميرا لأنك غادرت الصفحة')); } });

      /* قاموس الإشارات */
      const dChips = $('#d-chips'), dictEl = $('#dict');
      let dcat = 'all';
      const allSigns = () => Logic.SIGNS.concat(customs.map((c) => ({ id: c.id, key: c.vec ? 'custom' : null, word: c.word, emoji: c.vec ? '⭐' : '💬', cat: 'mine', how: '', custom: true })));
      function renderChips() {
        const cats = Object.entries(Logic.SIGN_CATS).map(([k, n]) => [k, T(n)]).concat([['fav', T('⭐ المفضلة')], ['mine', T('✨ إضافاتي')]]);
        dChips.innerHTML = `<button type="button" class="chip" data-cat="all" aria-pressed="${dcat === 'all'}">${T("الكل")}</button>` +
          cats.map(([k, n]) => `<button type="button" class="chip" data-cat="${k}" aria-pressed="${dcat === k}">${esc(n)}</button>`).join('');
      }
      function renderDict() {
        const list = allSigns().filter((s) => dcat === 'all' || (dcat === 'cam' ? s.key : dcat === 'fav' ? favs.includes(s.word) : dcat === 'mine' ? s.custom : s.cat === dcat));
        if (!list.length) { dictEl.innerHTML = `<p class="muted" style="grid-column:1/-1">${esc(T('لا توجد عناصر هنا بعد. اضغط ☆ على أي بطاقة لإضافتها للمفضلة.'))}</p>`; return; }
        dictEl.innerHTML = list.map((s) => `
        <div class="sc">
          <button type="button" class="sign-card" data-w="${esc(s.word)}" aria-label="${esc(T(s.word))}. ${esc(T('اضغط لإضافتها للجملة'))}">
            <span class="e" aria-hidden="true">${s.emoji}</span>
            <span class="w">${esc(T(s.word))}</span>
            <span class="h">${esc(s.custom ? (s.key ? T('إشارتك الخاصة') : T('عبارتك الخاصة')) : s.key ? T(s.how) : T('عبارة جاهزة'))}</span>
            ${s.key ? '<span class="tag" aria-hidden="true">📷</span>' : ''}
          </button>
          <button type="button" class="fav" data-fav="${esc(s.word)}" aria-pressed="${favs.includes(s.word)}" aria-label="${esc(T('المفضلة'))}">${favs.includes(s.word) ? '★' : '☆'}</button>
        </div>`).join('');
      }
      dChips.addEventListener('click', (e) => {
        const b = e.target.closest('.chip'); if (!b) return;
        dcat = b.dataset.cat;
        $$('.chip', dChips).forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
        renderDict();
      });
      dictEl.addEventListener('click', (e) => {
        const fv = e.target.closest('.fav');
        if (fv) {
          const w = fv.dataset.fav;
          favs = favs.includes(w) ? favs.filter((x) => x !== w) : [...favs, w];
          store.set('favs', favs); renderDict();
          const nb = $$('.fav', dictEl).find((x) => x.dataset.fav === w); if (nb) nb.focus();
          return;
        }
        const b = e.target.closest('.sign-card'); if (b) addWord(b.dataset.w);
      });

      /* إشاراتي وعباراتي */
      const cList = $('#c-list'), cWord = $('#c-word');
      function renderCustoms() {
        cList.innerHTML = customs.map((c) => `<li class="med-item"><h3>${c.vec ? '📷' : '💬'} ${esc(c.word)}</h3><div class="row wrap-row"><button type="button" class="btn btn-sm btn-danger" data-del="${esc(c.id)}">${T("🗑 حذف")}</button></div></li>`).join('');
      }
      function addCustom(word, vec) {
        const w = word.trim().slice(0, 60);
        customs = customs.filter((c) => c.word !== w);
        customs.push({ id: 'u' + Date.now().toString(36), word: w, vec });
        store.set('customs', customs); renderCustoms(); renderDict(); cWord.value = '';
      }
      $('#c-phrase').addEventListener('click', () => {
        if (!cWord.value.trim()) { toast(T('اكتب الكلمة أو العبارة أولاً')); cWord.focus(); return; }
        addCustom(cWord.value, null); toast(T('تمت الإضافة'));
      });
      $('#c-rec').addEventListener('click', async () => {
        if (!cWord.value.trim()) { toast(T('اكتب الكلمة أو العبارة أولاً')); cWord.focus(); return; }
        if (rec) return;
        if (!running) await start();
        if (!running) return;
        rec = { word: cWord.value, frames: [], collecting: false };
        setStatus('ثبّت إشارتك أمام الكاميرا، سيبدأ التسجيل بعد 3 ثوانٍ.');
        setTimeout(() => { if (rec) { rec.collecting = true; setStatus('جاري التسجيل… ثبّت يدك.'); } }, 3000);
        setTimeout(() => {
          const r = rec; rec = null;
          if (!r || r.frames.length < 6) { setStatus('لم تظهر يدك بوضوح، حاول مرة أخرى.', true); return; }
          const n = r.frames.length, avg = r.frames[0].map((_, i) => r.frames.reduce((s, v) => s + v[i], 0) / n);
          addCustom(r.word, avg); setStatus('تم حفظ إشارتك. جرّبها الآن أمام الكاميرا.'); toast(T('تم حفظ الإشارة'));
        }, 4400);
      });
      cList.addEventListener('click', (e) => {
        const b = e.target.closest('[data-del]'); if (!b) return;
        customs = customs.filter((c) => c.id !== b.dataset.del); store.set('customs', customs); renderCustoms(); renderDict();
      });

      /* سجل الجمل */
      const histEl = $('#hist'), histBox = $('#hist-box');
      function renderHist() {
        histBox.hidden = !hist.length;
        histEl.innerHTML = hist.map((h, i) => `<button type="button" class="chip" data-h="${i}">${esc(h.map((x) => T(x)).join(' '))}</button>`).join('');
      }
      function pushHist() {
        if (!words.length) return;
        const k = words.join('|');
        hist = [words.slice(), ...hist.filter((h) => h.join('|') !== k)].slice(0, 10);
        store.set('hist', hist); renderHist();
      }
      histEl.addEventListener('click', (e) => {
        const b = e.target.closest('[data-h]'); if (!b) return;
        words = [...hist[+b.dataset.h]]; renderSentence(); speak(words.map((x) => T(x)).join(' '));
      });
      $('#hist-clear').addEventListener('click', () => { hist = []; store.set('hist', hist); renderHist(); });

      /* وضع التعلّم: الأزرار */
      $('#l-toggle').addEventListener('click', async () => {
        learn.on = !learn.on; learn.score = 0; learn.lock = false;
        if (learn.on) { nextTarget(); if (!running) await start(); } else renderLearn();
      });
      $('#l-skip').addEventListener('click', nextTarget);
      renderChips(); renderDict(); renderCustoms(); renderHist(); renderLearn();

      /* شاشة الطوارئ: عبارة بخط ضخم تُعرض لأي شخص */
      const sos = $('#sos'), sosText = $('#sos-text'), sosChips = $('#sos-chips');
      let sosIdx = 0, wake = null;
      const sosList = () => {
        const base = [T('أنا أصم ولا أسمع'), T('أحتاج إسعافاً'), T('أحتاج مساعدة'), T('اتصل بالشرطة'), T('أنا في خطر'), T('أنا تائه'), T('اكتب لي من فضلك')];
        return (words.length ? [{ t: words.map((x) => T(x)).join(' '), label: T('💬 جملتي') }] : []).concat(base.map((x) => ({ t: x, label: x })));
      };
      function renderSos() {
        const list = sosList();
        sosIdx = Math.min(sosIdx, list.length - 1);
        sosText.textContent = list[sosIdx].t;
        sosChips.innerHTML = list.map((it, i) => `<button type="button" class="btn${i === sosIdx ? ' btn-primary' : ''}" data-i="${i}" aria-pressed="${i === sosIdx}">${esc(it.label)}</button>`).join('');
      }
      $('#s-sos').addEventListener('click', async () => {
        sosIdx = 0; renderSos();
        if (!sos.open) sos.showModal();
        try { if (navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); } catch (e) { /* غير متاح */ }
      });
      sos.addEventListener('close', () => { if (wake) { wake.release().catch(() => {}); wake = null; } });
      $('#sos-close').addEventListener('click', () => sos.close());
      sosChips.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { sosIdx = +b.dataset.i; renderSos(); } });

      $('#s-speak').addEventListener('click', () => {
        if (!words.length) { toast(T('الجملة فارغة')); return; }
        pushHist();
        if (!speak(words.map((x) => T(x)).join(' '))) toast(T('متصفحك لا يدعم النطق الصوتي'));
      });
      $('#s-back').addEventListener('click', () => { words.pop(); renderSentence(); announce(T('تم حذف آخر كلمة')); });
      $('#s-clear').addEventListener('click', () => { words = []; renderSentence(); announce(T('تم مسح الجملة')); });
      $('#s-copy').addEventListener('click', async () => {
        const t = words.map((x) => T(x)).join(' ');
        if (!t) { toast(T('لا يوجد نص لنسخه')); return; }
        pushHist();
        try { await navigator.clipboard.writeText(t); toast(T('تم نسخ الجملة')); }
        catch (e) {
          const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
          try { document.execCommand('copy'); toast(T('تم نسخ الجملة')); } catch (_) { toast(T('تعذّر النسخ')); }
          ta.remove();
        }
      });

      function relang() {
        if (lastStatus) setStatus(lastStatus[0], lastStatus[1]);
        toggle.textContent = running ? T('إيقاف الكاميرا') : T('تشغيل الكاميرا');
        renderSentence(); renderChips(); renderDict(); renderCustoms(); renderHist(); renderLearn();
        if (sos.open) renderSos();
        if (lastStatus && !running) resetDetect();
      }
      return { stop, relang };
    })();

    /* ===================== دليل الفرز ===================== */
    const Waste = (function () {
      const grid = $('#w-grid'), q = $('#w-q'), chipsEl = $('#w-chips'), countEl = $('#w-count');
      let cat = 'all';

      function renderChips() {
        chipsEl.innerHTML = `<button type="button" class="chip" data-cat="all" aria-pressed="${cat === 'all'}">${T("الكل")}</button>` +
          Object.entries(Logic.CATS).map(([k, c]) => `<button type="button" class="chip" data-cat="${k}" aria-pressed="${cat === k}">${c.i} ${esc(T(c.n))}</button>`).join('');
      }

      function render() {
        const list = Logic.searchWaste(q.value, cat, T);
        countEl.textContent = list.length ? T('عدد النتائج: {n}', { n: list.length }) : '';
        if (!list.length) {
          grid.innerHTML = `<div class="card empty" style="grid-column:1/-1"><div class="empty-ic" aria-hidden="true">🔎</div><p>${T('لم نجد «{q}». جرّب كلمة أخرى مثل «بلاستيك» أو «بطارية».', { q: esc(q.value) })}</p></div>`;
          return;
        }
        grid.innerHTML = list.map((w) => {
          const c = Logic.CATS[w.cat];
          return `<article class="waste-card" style="--cat:${c.hex}">
            <h3><span class="em" aria-hidden="true">${w.emoji}</span>${esc(T(w.name))}</h3>
            <span class="bin">${c.i} ${esc(T(c.bin))}</span>
            <dl>
              <dt>${T("طريقة التجهيز")}</dt><dd>${esc(T(w.how))}</dd>
              <dt>${T("♻️ بدل الرمي")}</dt><dd>${esc(T(w.reuse))}</dd>
            </dl>
          </article>`;
        }).join('');
      }
      let timer;
      q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(render, 120); });
      chipsEl.addEventListener('click', (e) => {
        const b = e.target.closest('.chip'); if (!b) return;
        cat = b.dataset.cat;
        $$('.chip', chipsEl).forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
        render();
      });

      /* تحدّي الفرز */
      let cur = null, curOpts = [], score = 0, total = 0, answered = false, picked = null;
      const qItem = $('#q-item'), qOpts = $('#q-opts'), qFb = $('#q-feedback');
      function renderQ() {
        qItem.textContent = cur.emoji + ' ' + T('أين تضع: {n}؟', { n: T(cur.name) });
        qOpts.innerHTML = curOpts.map((k) => `<button type="button" class="btn" data-k="${k}">${Logic.CATS[k].i} ${esc(T(Logic.CATS[k].n))}</button>`).join('');
        qFb.className = 'quiz-fb'; qFb.textContent = '';
        if (answered) {
          const right = picked === cur.cat;
          $$('button', qOpts).forEach((x) => { if (x.dataset.k === cur.cat) x.dataset.state = 'right'; else if (x.dataset.k === picked) x.dataset.state = 'wrong'; });
          qFb.className = 'quiz-fb ' + (right ? 'ok' : 'no');
          qFb.textContent = right ? T('✔ إجابة صحيحة! أحسنت.') : T('✘ الإجابة الصحيحة: {c}. {h}', { c: T(Logic.CATS[cur.cat].n), h: T(cur.how) });
        }
        $('#q-score').textContent = T('النتيجة: {s} / {t}', { s: score, t: total });
      }
      function newQ() {
        answered = false; picked = null;
        cur = Logic.WASTE[Math.floor(Math.random() * Logic.WASTE.length)];
        const keys = Object.keys(Logic.CATS).filter((k) => k !== cur.cat).sort(() => Math.random() - 0.5).slice(0, 3);
        curOpts = [cur.cat, ...keys].sort(() => Math.random() - 0.5);
        renderQ();
      }
      qOpts.addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b || answered) return;
        answered = true; total++; picked = b.dataset.k;
        if (picked === cur.cat) score++;
        renderQ();
      });
      $('#q-next').addEventListener('click', newQ);
      renderChips(); render(); newQ();
      return { relang() { renderChips(); render(); renderQ(); } };
    })();

    /* ===================== مواعيد الدواء ===================== */
    const Meds = (() => {
      const PK = (b, pid) => (pid === 'main' ? b : b + ':' + pid);
      let profiles = store.get('profiles', [{ id: 'main', name: '' }]);
      if (!profiles.some((p) => p.id === 'main')) profiles.unshift({ id: 'main', name: '' });
      let cur = store.get('curProfile', 'main');
      if (!profiles.some((p) => p.id === cur)) cur = 'main';
      const loadP = (pid) => ({ meds: store.get(PK('meds', pid), []), log: store.get(PK('log', pid), {}) });
      let { meds, log } = loadP(cur);
      const alerts = {};
      const pname = (pid) => { const p = profiles.find((x) => x.id === pid); return p && p.name ? p.name : T('أنا'); };
      let editing = null;
      let formTimes = [];
      let audioCtx = null;

      const FOOD = { any: 'في أي وقت', before: 'قبل الأكل', with: 'مع الأكل', after: 'بعد الأكل', water: 'مع شرب الماء' };
      const food = (k) => T(FOOD[k] || '');
      const dateKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
      const nowMin = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
      const fmt = (t) => { const [h, m] = t.split(':').map(Number); const h12 = h % 12 || 12; return `${h12}:${String(m).padStart(2, '0')} ${h < 12 ? T('ص') : T('م')}`; };
      const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const save = () => { store.set(PK('meds', cur), meds); store.set(PK('log', cur), log); };
      function human(min) {
        if (min < 1) return T('الآن');
        if (lang !== 'ar') { const hh = Math.floor(min / 60), mm = min % 60; return [hh && hh + ' h', mm && mm + ' min'].filter(Boolean).join(' '); }
        const h = Math.floor(min / 60), m = min % 60, p = []; /*ar*/
        if (h) p.push(h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : h <= 10 ? `${h} ساعات` : `${h} ساعة`); /*ar*/
        if (m) p.push(m === 1 ? 'دقيقة' : m === 2 ? 'دقيقتين' : m <= 10 ? `${m} دقائق` : `${m} دقيقة`); /*ar*/
        return p.join(' و'); /*ar*/
      }

      function activeOn(m, date) {
        const ds = dateKey(date);
        if (m.start && ds < m.start) return false;
        if (m.end && ds > m.end) return false;
        if (m.repeat === 'weekdays') return (m.days || []).includes(date.getDay());
        if (m.repeat === 'interval') {
          const s = new Date((m.start || ds) + 'T00:00:00'), t = new Date(ds + 'T00:00:00');
          return Math.round((t - s) / 86400000) % Math.max(1, m.every || 1) === 0;
        }
        return true;
      }
      function doses(date = new Date(), M = meds, pid = cur) {
        const l = [];
        M.filter((m) => activeOn(m, date)).forEach((m) => m.times.forEach((t) => l.push({ key: m.id + '|' + t, med: m, time: t, pid })));
        return l.sort((a, b) => toMin(a.time) - toMin(b.time));
      }
      function statusOf(d, dk, L = log) {
        const s = (L[dk] || {})[d.key];
        if (s) return s;
        if (dk < dateKey()) return 'missed';
        const diff = nowMin() - toMin(d.time);
        if (diff < 0) return 'upcoming';
        return diff <= 30 ? 'due' : 'late';
      }
      function applyMark(M, L, key, val) {
        const dk = dateKey();
        L[dk] = L[dk] || {};
        const prev = L[dk][key], mm = M.find((x) => x.id === key.split('|')[0]);
        if (mm && typeof mm.stock === 'number') {
          if (val === 'taken' && prev !== 'taken') mm.stock = Math.max(0, mm.stock - 1);
          else if (prev === 'taken' && val !== 'taken') mm.stock += 1;
        }
        if (val) L[dk][key] = val; else delete L[dk][key];
      }
      function mark(key, val, pid = cur) {
        if (pid === cur) { applyMark(meds, log, key, val); save(); render(); return; }
        const d = loadP(pid);
        applyMark(d.meds, d.log, key, val);
        store.set(PK('meds', pid), d.meds); store.set(PK('log', pid), d.log);
      }

      /* ---- تنبيهات ---- */
      function beep() {
        if (!prefs.sound) return;
        try {
          audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
          if (audioCtx.state === 'suspended') audioCtx.resume();
          [0, 0.28, 0.56].forEach((off, i) => {
            const o = audioCtx.createOscillator(), g = audioCtx.createGain();
            o.type = 'sine'; o.frequency.value = i === 1 ? 988 : 784;
            g.gain.setValueAtTime(0.0001, audioCtx.currentTime + off);
            g.gain.exponentialRampToValueAtTime(0.25, audioCtx.currentTime + off + 0.03);
            g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + off + 0.24);
            o.connect(g); g.connect(audioCtx.destination);
            o.start(audioCtx.currentTime + off); o.stop(audioCtx.currentTime + off + 0.26);
          });
        } catch (e) { /* الصوت غير متاح */ }
      }

      function showAlert(d, id, real) {
        const box = $('#global-alerts');
        let el = document.getElementById('al-' + id);
        if (!el) {
          el = document.createElement('div');
          el.id = 'al-' + id;
          el.className = 'g-alert';
          el.dataset.pid = d.pid; el.dataset.key = d.key;
          el.setAttribute('role', 'alert');
          el.innerHTML = `
            <h2>${d.med.kind || '💊'} ${T("حان موعد دوائك")}</h2>
            <p class="g-q"><strong>${esc(askText(d))}</strong></p>
            ${d.med.dose ? `<p class="g-dose">💊 ${esc(d.med.dose)}</p>` : ''}
            ${profiles.length > 1 ? `<p class="small">👤 ${esc(pname(d.pid))}</p>` : ''}
            <div class="row">
              <button type="button" class="btn btn-ok btn-lg" data-a="take">${T("✔ تناولته")}</button>
              <button type="button" class="btn" data-a="snooze">${T("⏰ ذكّرني بعد 10 دقائق")}</button>
              <button type="button" class="btn btn-outline" data-a="skip">${T("تخطي")}</button>
            </div>`;
          el.addEventListener('click', (e) => {
            const b = e.target.closest('button'); if (!b) return;
            const a = b.dataset.a;
            if (real) {
              if (a === 'take') mark(d.key, 'taken', d.pid);
              else if (a === 'skip') mark(d.key, 'skipped', d.pid);
              else if (alerts[dateKey() + d.pid + d.key]) alerts[dateKey() + d.pid + d.key].next = Date.now() + 10 * 60000;
            }
            el.remove();
            if (window.speechSynthesis) window.speechSynthesis.cancel();
          });
          box.appendChild(el);
        }
      }
      /* جملة السؤال: «هل تناولت بنادول بعد الأكل؟» — بدون ذكر وقت الأكل إن كان «في أي وقت» */
      function askText(d) {
        const k = d.med.food;
        return k && k !== 'any' && FOOD[k] ? T('هل تناولت {n} {f}؟', { n: d.med.name, f: food(k) }) : T('هل تناولت {n}؟', { n: d.med.name });
      }
      /* النص المنطوق: بتشكيل «تَنَاوَلْتَ» (اللام ساكنة والتاء مفتوحة) في العربية فقط — العرض على الشاشة بدون تغيير */
      function spokenText(d) {
        const name = String(d.med.name || '').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, ' ').replace(/\s+/g, ' ').trim();
        let msg = askText(d).replace(d.med.name, '\u0001');
        if (lang === 'ar') msg = msg.replace('تناولت', 'تَنَاوَلْتَ');
        msg = msg.replace('\u0001', name);
        if (profiles.length > 1) msg += T('، لـ {p}', { p: pname(d.pid) });
        return msg.replace(/\s+/g, ' ').trim();
      }
      /* تكرار التنبيه (نغمة + نطق) كل 15 ثانية إلى أن يُغلق التنبيه بـ «تناولته» / «تأجيل» / «تخطي» */
      const repeaters = {};
      function startRepeat(d, id) {
        if (repeaters[id]) return;
        repeaters[id] = setInterval(() => {
          if (!document.getElementById('al-' + id)) { clearInterval(repeaters[id]); delete repeaters[id]; return; }
          beep();
          if (prefs.voice) setTimeout(() => { if (document.getElementById('al-' + id)) speak(spokenText(d)); }, prefs.sound ? 950 : 0);
        }, 15000);
      }
      function fireAlert(d, id, real = true) {
        showAlert(d, id, real);
        beep();
        const msg = askText(d) + (profiles.length > 1 ? T('، لـ {p}', { p: pname(d.pid) }) : '');
        if (prefs.voice) setTimeout(() => speak(spokenText(d)), prefs.sound ? 950 : 0);
        startRepeat(d, id);
        try {
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(T('حان موعد الدواء'), { body: msg, tag: id, lang, dir: dirOf(lang), requireInteraction: true });
          }
        } catch (e) { /* الإشعارات غير متاحة */ }
      }
      function syncAlerts() {
        $$('.g-alert').forEach((el) => {
          if (el.id.startsWith('al-test') || !el.dataset.key) return;
          const L = el.dataset.pid === cur ? log : loadP(el.dataset.pid).log;
          if ((L[dateKey()] || {})[el.dataset.key]) el.remove();
        });
      }
      function tick() {
        const dk = dateKey(), now = Date.now(), nm = nowMin();
        profiles.forEach((p) => {
          const data = p.id === cur ? { meds, log } : loadP(p.id);
          doses(new Date(), data.meds, p.id).forEach((d) => {
            const st = statusOf(d, dk, data.log);
            const age = nm - toMin(d.time);
            if ((st === 'due' || st === 'late') && age <= 90) {
              const id = dk + p.id + d.key;
              const a = alerts[id] || (alerts[id] = { n: 0, next: 0 });
              if (a.n < 4 && now >= a.next) { a.n++; a.next = now + 10 * 60000; fireAlert(d, id); }
            }
          });
        });
        renderNext();
        syncAlerts();
      }

      /* ---- العرض ---- */
      function renderNext() {
        const card = $('#next-card'), dk = dateKey();
        const all = doses();
        if (!all.length) {
          card.className = 'card next-card';
          card.innerHTML = `<span class="ico" aria-hidden="true">💊</span><div><h2>${T("لا توجد أدوية بعد")}</h2><p>${T("أضف دواءك الأول من النموذج، أو جرّب بيانات تجريبية.")}</p></div><button type="button" class="btn btn-primary" id="load-sample">${T("تحميل أمثلة تجريبية")}</button>`;
          return;
        }
        const pending = all.filter((d) => !(log[dk] || {})[d.key]);
        if (!pending.length) {
          card.className = 'card next-card done';
          card.innerHTML = `<span class="ico" aria-hidden="true">🎉</span><div><h2>${T("أحسنت! أنهيت جرعات اليوم")}</h2><p>${T("استمر على هذا الالتزام.")}</p></div>`;
          return;
        }
        const n = pending[0], st = statusOf(n, dk), diff = toMin(n.time) - nowMin();
        const due = st === 'due' || st === 'late';
        card.className = 'card next-card' + (due ? ' due' : '');
        card.innerHTML = `<span class="ico" aria-hidden="true">${due ? '⏰' : (n.med.kind || '💊')}</span>
          <div><h2>${due ? T('حان موعد:') : T('الجرعة القادمة:')} ${esc(n.med.name)}</h2>
          <p>${fmt(n.time)} — ${due ? (st === 'late' ? T('متأخرة {t}', { t: human(-diff) }) : T('الآن')) : T('بعد {t}', { t: human(diff) })}${n.med.dose ? ' • ' + esc(n.med.dose) : ''}</p></div>
          ${due ? `<button type="button" class="btn btn-ok btn-lg" data-act="taken" data-key="${esc(n.key)}">${T("✔ تناولته")}</button>` : ''}`;
      }

      function renderToday() {
        const dk = dateKey(), list = doses(), ul = $('#doses');
        $('#today-date').textContent = new Date().toLocaleDateString(LOCALES[lang], { weekday: 'long', day: 'numeric', month: 'long' });
        const taken = list.filter((d) => (log[dk] || {})[d.key] === 'taken').length;
        const pct = list.length ? Math.round((taken / list.length) * 100) : 0;
        $('#prog').setAttribute('aria-valuenow', pct);
        $('#prog-fill').style.width = pct + '%';
        $('#prog-label').textContent = list.length ? T('تناولت {a} من {b} جرعات اليوم ({p}%)', { a: taken, b: list.length, p: pct }) : T('لا توجد جرعات مجدولة اليوم.');
        if (!list.length) { ul.innerHTML = ('<li class="empty">' + T('أضف دواءً ليظهر جدول اليوم هنا.') + '</li>'); return; }
        ul.innerHTML = list.map((d) => {
          const st = statusOf(d, dk);
          const B = {
            taken: ('<span class="badge ok">' + T('✔ تم التناول') + '</span>'),
            skipped: ('<span class="badge">' + T('⏭ تم التخطي') + '</span>'),
            upcoming: ('<span class="badge">' + T('🕒 قادمة') + '</span>'),
            due: ('<span class="badge warn">' + T('⏰ حان الموعد') + '</span>'),
            late: ('<span class="badge bad">' + T('⚠ متأخرة') + '</span>'),
          }[st];
          const acts = (st === 'taken' || st === 'skipped')
            ? `<button type="button" class="btn btn-sm btn-outline" data-act="undo" data-key="${esc(d.key)}">${T("↩ تراجع")}</button>`
            : `<button type="button" class="btn btn-ok" data-act="taken" data-key="${esc(d.key)}">${T("✔ تناولته")}</button><button type="button" class="btn btn-sm btn-outline" data-act="skipped" data-key="${esc(d.key)}">${T("تخطي")}</button>`;
          return `<li class="dose ${st}">
            <div class="t">${fmt(d.time)}</div>
            <div><div class="n">${d.med.kind || '💊'} ${esc(d.med.name)}</div><div class="d">${esc(d.med.dose || '')}${d.med.dose ? ' • ' : ''}${esc(food(d.med.food))}</div>${d.med.notes ? `<div class="d">📝 ${esc(d.med.notes)}</div>` : ''}</div>
            <div class="act">${B}${acts}</div></li>`;
        }).join('');
      }

      function renderBars() {
        const el = $('#bars'), note = $('#bars-note');
        if (!meds.length) { el.innerHTML = ''; note.textContent = T('ستظهر الإحصاءات بعد إضافة أدويتك.'); el.setAttribute('aria-label', T('لا توجد بيانات')); return; }
        const days = [];
        for (let i = 6; i >= 0; i--) {
          const d = new Date(); d.setDate(d.getDate() - i);
          const l = log[dateKey(d)] || {}, ds = doses(d);
          const taken = ds.filter((x) => l[x.key] === 'taken').length;
          days.push({ day: d.toLocaleDateString(LOCALES[lang], { weekday: 'short' }), pct: ds.length ? Math.round((taken / ds.length) * 100) : null });
        }
        const lbl = (d) => (d.pct === null ? '–' : d.pct + '%');
        el.innerHTML = days.map((d) => `<div class="bar-col"><span class="bar-pct">${lbl(d)}</span><div class="bar-body ${d.pct ? '' : 'zero'}" style="height:${Math.max(d.pct || 0, 2) * 0.8}%"></div><span class="bar-day">${esc(d.day)}</span></div>`).join('');
        el.setAttribute('aria-label', T('نسبة الالتزام:') + ' ' + days.map((d) => `${d.day} ${lbl(d)}`).join(lang === 'ar' ? '\u060c ' : ', '));
        const vals = days.filter((d) => d.pct !== null);
        const avg = vals.length ? Math.round(vals.reduce((s, d) => s + d.pct, 0) / vals.length) : 0;
        note.textContent = T('متوسط التزامك الأسبوعي نحو {a}%. الحساب تقريبي ويعتمد على جدول أدويتك الحالي.', { a: avg });
      }

      function renderList() {
        const ul = $('#med-list');
        if (!meds.length) { ul.innerHTML = ('<li class="empty">' + T('لم تضف أي دواء بعد.') + '</li>'); return; }
        ul.innerHTML = meds.map((m) => `<li class="med-item">
          <h3>${m.kind || '💊'} ${esc(m.name)}</h3>
          <div class="meta">${esc(m.dose || T('بدون جرعة محددة'))} • ${esc(food(m.food))}${m.notes ? ' • ' + esc(m.notes) : ''}${typeof m.stock === 'number' ? ' • ' + esc(T('📦 متبقي {s}', { s: m.stock })) : ''}</div>
          <div class="meta">🗓 ${esc(schedText(m))}${m.end && m.end < dateKey() ? ' • 🏁 ' + esc(T('انتهى العلاج')) : ''}</div>
          <div class="times">${m.times.map((t) => `<span>${fmt(t)}</span>`).join('')}</div>
          <div class="row wrap-row"><button type="button" class="btn btn-sm" data-edit="${m.id}">${T("✎ تعديل")}</button><button type="button" class="btn btn-sm btn-danger" data-del="${m.id}">${T("🗑 حذف")}</button></div>
        </li>`).join('');
      }

      const wd = (i) => new Date(2024, 0, 7 + i).toLocaleDateString(LOCALES[lang], { weekday: 'short' });
      const fdate = (s) => new Date(s + 'T00:00:00').toLocaleDateString(LOCALES[lang], { day: 'numeric', month: 'short', year: 'numeric' });
      function schedText(m) {
        const sep = lang === 'ar' ? '\u060c ' : ', ';
        let s = m.repeat === 'weekdays' ? (m.days || []).map(wd).join(sep) : m.repeat === 'interval' ? (m.every === 2 ? T('كل يومين') : T('كل {n} يوم', { n: m.every || 2 })) : T('كل يوم');
        if (m.end) s += ' • ' + T('حتى {d}', { d: fdate(m.end) });
        return s;
      }
      const daysLeft = (m) => Math.floor(m.stock / Math.max(1, m.times.length));
      function renderStock() {
        const el = $('#stock-warn'), today = dateKey();
        const live = meds.filter((m) => !(m.end && m.end < today));
        const lines = live.filter((m) => typeof m.stock === 'number' && daysLeft(m) <= 7)
          .map((m) => `⚠ ${m.name}: ` + (m.stock > 0 ? T('المتبقي: {s} (يكفي لنحو {d} من الأيام)', { s: m.stock, d: daysLeft(m) }) : T('انتهت الكمية، حان وقت إعادة الشراء')));
        const act = doses(), close = [];
        for (let i = 0; i < act.length; i++) {
          for (let k = i + 1; k < act.length; k++) {
            const a = act[i], b = act[k], g = Math.abs(toMin(a.time) - toMin(b.time));
            if (a.med.id !== b.med.id && g > 0 && g < 30 && close.length < 3) close.push(T('⏱ {a} و{b}: موعدان متقاربان ({x} / {y})', { a: a.med.name, b: b.med.name, x: fmt(a.time), y: fmt(b.time) }));
          }
        }
        if (close.length) close.push(T('للتذكير فقط وليس نصيحة طبية. اسأل الطبيب أو الصيدلي عن أي تداخل بين الأدوية.'));
        const all = lines.concat(close);
        el.hidden = !all.length;
        el.innerHTML = all.map((t) => `<p>${esc(t)}</p>`).join('');
      }
      function render() { renderNext(); renderToday(); renderBars(); renderList(); renderStock(); }

      /* ---- النموذج ---- */
      const f = { name: $('#m-name'), dose: $('#m-dose'), kind: $('#m-kind'), time: $('#m-time'), food: $('#m-food'), notes: $('#m-notes'), stock: $('#m-stock'), repeat: $('#m-repeat'), every: $('#m-every'), start: $('#m-start'), end: $('#m-end'), err: $('#m-err') };
      let formDays = [];
      function renderDays() {
        const order = lang === 'ar' ? [6, 0, 1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6, 0];
        $('#m-days').innerHTML = order.map((i) => `<button type="button" class="chip" data-d="${i}" aria-pressed="${formDays.includes(i)}">${esc(wd(i))}</button>`).join('');
      }
      function syncRepeat() { const r = f.repeat.value; $('#m-every-box').hidden = r !== 'interval'; $('#m-days-box').hidden = r !== 'weekdays'; }
      f.repeat.addEventListener('change', syncRepeat);
      $('#m-days').addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if (!b) return; const d = +b.dataset.d; formDays = formDays.includes(d) ? formDays.filter((x) => x !== d) : [...formDays, d]; renderDays(); });
      /* ---- منتقي الوقت ---- */
      const tp = { h: 8, m: 0, pm: false };
      const pad2 = (n) => String(n).padStart(2, '0');
      const tpValue = () => `${pad2((tp.h % 12) + (tp.pm ? 12 : 0))}:${pad2(tp.m)}`;
      const TP_PRESETS = [['🌅', 'الصباح', '08:00'], ['☀️', 'الظهر', '14:00'], ['🌇', 'المساء', '20:00'], ['🌙', 'قبل النوم', '22:00']];
      function tpRender() {
        const h = $('#tp-h'), m = $('#tp-m');
        h.value = String(tp.h); m.value = pad2(tp.m);
        h.setAttribute('aria-valuenow', tp.h); m.setAttribute('aria-valuenow', tp.m);
        $('#tp-am').setAttribute('aria-pressed', String(!tp.pm));
        $('#tp-pm').setAttribute('aria-pressed', String(tp.pm));
      }
      function tpStep(part, dir, step) {
        if (part === 'h') tp.h = ((tp.h - 1 + dir + 12) % 12) + 1;
        else if (step === 5) tp.m = ((dir > 0 ? (Math.floor(tp.m / 5) + 1) * 5 : (Math.ceil(tp.m / 5) - 1) * 5) + 60) % 60;
        else tp.m = (tp.m + dir + 60) % 60;
        tpRender();
      }
      function tpDefault() {
        const n = new Date(); n.setMinutes(Math.ceil((n.getMinutes() + 1) / 5) * 5, 0, 0);
        tp.h = n.getHours() % 12 || 12; tp.m = n.getMinutes(); tp.pm = n.getHours() >= 12;
        tpRender();
      }
      function tpCommit(part) {
        const el = $(part === 'h' ? '#tp-h' : '#tp-m');
        const n = parseInt(el.value.replace(/[^0-9]/g, ''), 10);
        if (Number.isNaN(n)) { tpRender(); return; }
        if (part === 'h') {
          if (n >= 13 && n <= 23) { tp.h = n - 12; tp.pm = true; }
          else if (n === 0) { tp.h = 12; tp.pm = false; }
          else tp.h = Math.min(12, Math.max(1, n));
        } else tp.m = Math.min(59, Math.max(0, n));
        tpRender();
      }
      ['h', 'm'].forEach((part) => {
        $('#tp-' + part + '-up').addEventListener('click', () => tpStep(part, 1, 5));
        $('#tp-' + part + '-dn').addEventListener('click', () => tpStep(part, -1, 5));
        const inp = $('#tp-' + part);
        inp.addEventListener('focus', () => inp.select());
        inp.addEventListener('change', () => tpCommit(part));
        inp.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowUp') { e.preventDefault(); tpCommit(part); tpStep(part, 1, e.shiftKey ? 5 : 1); }
          else if (e.key === 'ArrowDown') { e.preventDefault(); tpCommit(part); tpStep(part, -1, e.shiftKey ? 5 : 1); }
          else if (e.key === 'Enter') { e.preventDefault(); tpCommit(part); addTime(); }
        });
      });
      $('#tp-am').addEventListener('click', () => { tp.pm = false; tpRender(); });
      $('#tp-pm').addEventListener('click', () => { tp.pm = true; tpRender(); });
      $('#tp-presets').addEventListener('click', (e) => {
        const b = e.target.closest('[data-t]'); if (!b) return;
        const v = b.dataset.t;
        if (formTimes.includes(v)) { formTimes = formTimes.filter((t) => t !== v); renderFormTimes(); }
        else addTime(v);
      });
      function renderFormTimes() {
        const ul = $('#m-times');
        ul.innerHTML = formTimes.map((t) => `<li>${fmt(t)}<button type="button" data-rm="${t}" aria-label="${esc(T('حذف الموعد {t}', { t: fmt(t) }))}">✕</button></li>`).join('');
        $('#tp-presets').innerHTML = TP_PRESETS.map(([ic, name, v]) => `<button type="button" class="chip" data-t="${v}" aria-pressed="${formTimes.includes(v)}"><span aria-hidden="true">${ic}</span> ${esc(T(name))} ${fmt(v)}</button>`).join('');
      }
      function addTime(v) {
        v = typeof v === 'string' ? v : tpValue();
        if (formTimes.includes(v)) { f.err.textContent = T('هذا الموعد مضاف بالفعل.'); return; }
        f.err.textContent = '';
        formTimes.push(v); formTimes.sort((a, b) => toMin(a) - toMin(b));
        renderFormTimes();
        announce(T('أُضيف الموعد {t}', { t: fmt(v) }));
      }
      function resetForm() {
        editing = null; formTimes = []; formDays = [];
        $('#med-form').reset(); renderFormTimes(); tpDefault();
        f.start.value = dateKey(); renderDays(); syncRepeat();
        f.err.textContent = ''; f.name.removeAttribute('aria-invalid');
        $('#form-title').textContent = T('إضافة دواء'); $('#m-submit').textContent = T('حفظ الدواء'); $('#m-cancel').hidden = true;
      }
      $('#m-add-time').addEventListener('click', () => addTime());
            $('#m-times').addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (b) { formTimes = formTimes.filter((t) => t !== b.dataset.rm); renderFormTimes(); } });
      $('#m-cancel').addEventListener('click', resetForm);

      $('#med-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const name = f.name.value.trim();
        if (!name) { f.err.textContent = T('من فضلك اكتب اسم الدواء.'); f.name.setAttribute('aria-invalid', 'true'); f.name.focus(); return; }
        if (!formTimes.length) { f.err.textContent = T('أضف موعداً واحداً على الأقل.'); $('#m-add-time').focus(); return; }
        if (f.repeat.value === 'weekdays' && !formDays.length) { f.err.textContent = T('اختر يوماً واحداً على الأقل.'); return; }
        if (f.end.value && f.end.value < (f.start.value || dateKey())) { f.err.textContent = T('تاريخ الانتهاء قبل تاريخ البداية.'); f.end.focus(); return; }
        f.name.removeAttribute('aria-invalid'); f.err.textContent = '';
        const rec = { id: editing || uid(), name, dose: f.dose.value.trim(), kind: f.kind.value, times: [...formTimes], food: f.food.value, notes: f.notes.value.trim(), stock: f.stock.value === '' ? null : Math.max(0, parseInt(f.stock.value, 10) || 0), repeat: f.repeat.value, days: [...formDays].sort(), every: Math.max(2, parseInt(f.every.value, 10) || 2), start: f.start.value || dateKey(), end: f.end.value || null };
        if (editing) meds = meds.map((m) => (m.id === editing ? rec : m)); else meds.push(rec);
        save(); render();
        toast(editing ? T('تم حفظ التعديلات') : T('تمت إضافة الدواء'));
        announce(editing ? T('تم حفظ التعديلات') : T('تمت إضافة الدواء {n}', { n: name }));
        resetForm();
      });

      $('#med-list').addEventListener('click', (e) => {
        const ed = e.target.closest('[data-edit]'), del = e.target.closest('[data-del]');
        if (ed) {
          const m = meds.find((x) => x.id === ed.dataset.edit); if (!m) return;
          editing = m.id; formTimes = [...m.times];
          f.name.value = m.name; f.dose.value = m.dose || ''; f.kind.value = m.kind || '💊'; f.food.value = m.food || 'any'; f.notes.value = m.notes || ''; f.stock.value = typeof m.stock === 'number' ? m.stock : '';
          f.repeat.value = m.repeat || 'daily'; formDays = [...(m.days || [])]; f.every.value = m.every || 2; f.start.value = m.start || dateKey(); f.end.value = m.end || ''; renderDays(); syncRepeat();
          renderFormTimes();
          $('#form-title').textContent = T('تعديل: {n}', { n: m.name }); $('#m-submit').textContent = T('حفظ التعديلات'); $('#m-cancel').hidden = false;
          $('#med-form').scrollIntoView({ block: 'center', behavior: root.getAttribute('data-motion') === 'reduced' ? 'auto' : 'smooth' });
          f.name.focus();
        }
        if (del) {
          const m = meds.find((x) => x.id === del.dataset.del);
          if (m && window.confirm(T('هل تريد حذف «{n}» نهائياً؟', { n: m.name }))) {
            meds = meds.filter((x) => x.id !== m.id); save(); render(); toast(T('تم حذف الدواء')); announce(T('تم حذف الدواء'));
            if (editing === m.id) resetForm();
          }
        }
      });

      const onAct = (e) => {
        const b = e.target.closest('[data-act]'); if (!b) return;
        const a = b.dataset.act;
        if (a === 'undo') mark(b.dataset.key, null); else mark(b.dataset.key, a);
        announce(a === 'taken' ? T('تم تسجيل الجرعة') : a === 'skipped' ? T('تم تخطي الجرعة') : T('تم التراجع'));
        if (a === 'taken') toast(T('✔ أحسنت! تم تسجيل الجرعة'));
      };
      $('#doses').addEventListener('click', onAct);
      $('#next-card').addEventListener('click', (e) => {
        if (e.target.closest('#load-sample')) { loadSample(); return; }
        onAct(e);
      });

      function loadSample() {
        const n = new Date(); n.setMinutes(n.getMinutes() + 2);
        const soon = `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`;
        meds = [
          { id: uid(), name: T('فيتامين د'), dose: T('قرص واحد'), kind: '💊', times: ['09:00'], food: 'after', notes: '' },
          { id: uid(), name: T('دواء الضغط'), dose: T('قرص 5 ملجم'), kind: '💊', times: ['08:00', '20:00'], food: 'any', notes: T('في نفس الموعد يومياً') },
          { id: uid(), name: T('تجربة التنبيه'), dose: T('جرعة تجريبية'), kind: '💧', times: [soon], food: 'any', notes: T('ستظهر بعد دقيقتين تقريباً') },
        ];
        save(); render();
        toast(T('أضفنا أمثلة، أحدها بعد دقيقتين لتجربة التنبيه'));
        announce(T('تم تحميل أمثلة تجريبية'));
      }

      /* ---- الإشعارات ---- */
      function notifStatus() {
        const s = $('#n-status');
        if (!('Notification' in window)) { s.textContent = T('متصفحك لا يدعم إشعارات النظام، سنستخدم التنبيه داخل الصفحة والصوت.'); return; }
        const p = Notification.permission;
        s.textContent = p === 'granted' ? T('✔ إشعارات المتصفح مفعّلة.') : p === 'denied' ? T('الإشعارات محظورة. فعّلها من إعدادات الموقع في المتصفح.') : T('الإشعارات غير مفعّلة بعد.');
      }
      $('#n-perm').addEventListener('click', async () => {
        if (!('Notification' in window)) { notifStatus(); return; }
        try { await Notification.requestPermission(); } catch (e) { /* تجاهل */ }
        notifStatus();
      });
      $('#n-test').addEventListener('click', () => {
        const d = { key: 'test', med: { name: T('دواء تجريبي'), dose: T('جرعة تجريبية'), kind: '💊', food: 'after' } };
        const el = document.getElementById('al-test-' + 'x'); if (el) el.remove();
        fireAlert(d, 'test-x', false);
      });

      /* ---- الأشخاص ---- */
      const psel = $('#profile-select');
      function renderProfiles() {
        psel.innerHTML = profiles.map((p) => `<option value="${esc(p.id)}">${esc(pname(p.id))}</option>`).join('');
        psel.value = cur;
        $('#profile-del').hidden = cur === 'main';
      }
      function switchProfile(pid) {
        cur = pid; store.set('curProfile', cur);
        ({ meds, log } = loadP(cur));
        resetForm(); render(); renderProfiles(); syncAlerts();
      }
      psel.addEventListener('change', () => switchProfile(psel.value));
      $('#profile-add').addEventListener('click', () => {
        if (profiles.length >= 8) { toast(T('الحد الأقصى 8 أشخاص')); return; }
        const n = (window.prompt(T('اسم الشخص (مثال: أبي)')) || '').trim().slice(0, 30);
        if (!n) return;
        const id = uid(); profiles.push({ id, name: n }); store.set('profiles', profiles); switchProfile(id);
      });
      $('#profile-rename').addEventListener('click', () => {
        const p = profiles.find((x) => x.id === cur);
        const n = (window.prompt(T('اسم الشخص'), pname(cur)) || '').trim().slice(0, 30);
        if (!n) return;
        p.name = n; store.set('profiles', profiles); renderProfiles(); render();
      });
      $('#profile-del').addEventListener('click', () => {
        if (cur === 'main') return;
        if (!window.confirm(T('هل تريد حذف «{n}» وكل أدويته نهائياً؟', { n: pname(cur) }))) return;
        const gone = cur;
        profiles = profiles.filter((p) => p.id !== gone); store.set('profiles', profiles);
        try { localStorage.removeItem('sanad:' + PK('meds', gone)); localStorage.removeItem('sanad:' + PK('log', gone)); } catch (e) { /* تجاهل */ }
        switchProfile('main');
      });

      /* ---- تصدير / استيراد / طباعة ---- */
      const KINDS = ['💊', '🧴', '💉', '💧', '🧪'];
      $('#med-export').addEventListener('click', () => {
        if (!meds.length) { toast(T('لا توجد أدوية لتصديرها')); return; }
        const blob = new Blob([JSON.stringify({ app: 'sanad', version: 1, meds, log }, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = 'sanad-meds-' + dateKey() + '.json';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        toast(T('تم حفظ ملف الأدوية'));
      });
      const clean = (m) => {
        if (!m || typeof m.name !== 'string' || !Array.isArray(m.times)) return null;
        const times = [...new Set(m.times.filter((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)))].sort((a, b) => toMin(a) - toMin(b));
        if (!m.name.trim() || !times.length) return null;
        return {
          id: /^[\w-]{3,40}$/.test(m.id) ? m.id : uid(), name: m.name.trim().slice(0, 60), dose: String(m.dose || '').slice(0, 60),
          kind: KINDS.includes(m.kind) ? m.kind : '💊', times, food: Object.prototype.hasOwnProperty.call(FOOD, m.food) ? m.food : 'any',
          notes: String(m.notes || '').slice(0, 120), stock: Number.isFinite(m.stock) ? Math.max(0, Math.floor(m.stock)) : null,
          repeat: ['daily', 'weekdays', 'interval'].includes(m.repeat) ? m.repeat : 'daily',
          days: Array.isArray(m.days) ? [...new Set(m.days.filter((x) => Number.isInteger(x) && x >= 0 && x <= 6))] : [],
          every: Number.isInteger(m.every) ? Math.min(60, Math.max(2, m.every)) : 2,
          start: /^\d{4}-\d{2}-\d{2}$/.test(m.start) ? m.start : dateKey(), end: /^\d{4}-\d{2}-\d{2}$/.test(m.end) ? m.end : null,
        };
      };
      $('#med-import-btn').addEventListener('click', () => $('#med-import').click());
      $('#med-import').addEventListener('change', (e) => {
        const file = e.target.files[0]; e.target.value = '';
        if (!file) return;
        const rdr = new FileReader();
        rdr.onload = () => {
          try {
            const data = JSON.parse(rdr.result);
            const list = (Array.isArray(data.meds) ? data.meds : []).map(clean).filter(Boolean).slice(0, 100);
            if (!list.length) throw new Error('empty');
            if (meds.length && !window.confirm(T('سيتم استبدال أدويتك الحالية بالموجودة في الملف. هل تريد المتابعة؟'))) return;
            const ids = new Set(list.map((m) => m.id)), nl = {};
            Object.entries(data.log && typeof data.log === 'object' ? data.log : {}).forEach(([d, v]) => {
              if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !v || typeof v !== 'object') return;
              Object.entries(v).forEach(([k, s]) => { if (ids.has(k.split('|')[0]) && (s === 'taken' || s === 'skipped')) (nl[d] = nl[d] || {})[k] = s; });
            });
            meds = list; log = nl; save(); resetForm(); render();
            toast(T('تم استيراد {n} دواء', { n: list.length }));
          } catch (err) { toast(T('ملف غير صالح، اختر ملفاً تم تصديره من سند.')); }
        };
        rdr.readAsText(file);
      });
      $('#med-print').addEventListener('click', () => {
        if (!meds.length) { toast(T('لا توجد أدوية للطباعة')); return; }
        const vals = [];
        for (let i = 0; i < 7; i++) { const d = new Date(); d.setDate(d.getDate() - i); const l = log[dateKey(d)] || {}, ds = doses(d); if (ds.length) vals.push(ds.filter((x) => l[x.key] === 'taken').length / ds.length); }
        const avg = vals.length ? Math.round((vals.reduce((s, v) => s + v, 0) / vals.length) * 100) : 0;
        $('#print-sheet').innerHTML = `<h1>${esc(T('جدول أدويتي'))}${profiles.length > 1 ? ' — ' + esc(pname(cur)) : ''}</h1><p>${esc(new Date().toLocaleDateString(LOCALES[lang], { dateStyle: 'full' }))}</p>
          <table><thead><tr><th>${esc(T('الدواء'))}</th><th>${esc(T('الجرعة'))}</th><th>${esc(T('مواعيد التناول'))}</th><th>${esc(T('مع الأكل؟'))}</th><th>${esc(T('ملاحظات'))}</th><th>${esc(T('المتبقي'))}</th></tr></thead><tbody>
          ${meds.map((m) => `<tr><td>${m.kind || '💊'} ${esc(m.name)}</td><td>${esc(m.dose || '')}</td><td>${m.times.map((t) => fmt(t)).join(lang === 'ar' ? '\u060c ' : ', ')}<br><small>${esc(schedText(m))}</small></td><td>${esc(food(m.food))}</td><td>${esc(m.notes || '')}</td><td>${typeof m.stock === 'number' ? m.stock : ''}</td></tr>`).join('')}
          </tbody></table><p>${esc(T('نسبة الالتزام خلال آخر 7 أيام: {a}%', { a: avg }))}</p><p><small>${esc(T('هذا الجدول للتذكير فقط وليس بديلاً عن استشارة الطبيب أو الصيدلي.'))}</small></p>`;
        window.print();
      });

      /* ---- بدء التشغيل ---- */
      notifStatus();
      resetForm(); renderProfiles();
      render();
      setInterval(tick, 20000);
      setTimeout(tick, 1500);

      function relang() {
        render(); renderFormTimes(); notifStatus(); renderDays(); renderProfiles();
        const em = editing && meds.find((x) => x.id === editing);
        $('#form-title').textContent = em ? T('تعديل: {n}', { n: em.name }) : T('إضافة دواء');
        $('#m-submit').textContent = em ? T('حفظ التعديلات') : T('حفظ الدواء');
      }
      return { render, relang };
    })();

    /* ===================== شرح فكرة كل أداة ===================== */
    const P = (t) => `<p class="st-p">${t}</p>`;
    const Q = (t) => `<blockquote class="st-quote">${t}</blockquote>`;
    const UL = (a) => `<ul class="st-list">${a.map((x) => `<li>${x}</li>`).join('')}</ul>`;
    const OL = (a) => `<ol class="st-steps">${a.map(([h, t]) => `<li><strong>${h}</strong><span>${t}</span></li>`).join('')}</ol>`;
    const IMP = (a) => `<div class="st-impact">${a.map(([i, h, t]) => `<div class="st-card"><span class="st-ic" aria-hidden="true">${i}</span><strong>${h}</strong><span>${t}</span></div>`).join('')}</div>`;
    const NOTE = (t) => `<p class="st-note">${t}</p>`;
    const TABS = ['❤️ قصتنا', '🧩 المشكلة', '💡 الحل', '🌍 الأثر'];

    const getStories = () => ({
      home: {
        hook: T('تقنية صغيرة قد تصنع فرقًا كبيرًا في يوم إنسان'),
        panels: [
          P(T('بدأت الفكرة من أسئلة بسيطة: ماذا لو استطاع شخص أصم أن يطلب المساعدة وهو واثق أن أحدًا سيفهمه؟ وماذا لو تذكّر أبوك دواءه في موعده دون أن يتصل به أحد؟')) +
            P(T('«سند» ليس تطبيقًا ضخمًا، بل ثلاث أدوات صغيرة تقف بجانب الناس في اللحظات التي يحتاجون فيها إلى سند.')) +
            Q(T('أجمل التقنيات هي التي تخدم الإنسان بهدوء، دون أن تطلب منه أن يتعلّم كيف يستخدمها.')),
          P(T('ثلاث مشكلات يومية يعيشها كثيرون بصمت:')) +
            UL([T('<strong>حاجز التواصل</strong> بين الصم والسامعين.'), T('<strong>حيرة الفرز:</strong> أين أضع البطارية؟ وأين أرمي الزيت المستعمل؟'), T('<strong>نسيان الدواء</strong> عند كبار السن والمرضى.')]) +
            P(T('والأصعب أن الحلول المتاحة غالبًا معقدة، أو تطلب حسابًا، أو لا تخاطب الناس بعربية بسيطة.')),
          P(T('منصة واحدة وثلاث أدوات، تقوم على ثلاثة مبادئ: <strong>بساطة</strong> تناسب الجميع، و<strong>إتاحة</strong> لكل القدرات، و<strong>خصوصية</strong> تُبقي بياناتك عندك.')) +
            OL([[T('افتح الموقع'), T('بلا تسجيل ولا تثبيت.')], [T('اختر الأداة'), T('من القائمة أو من الصفحة الرئيسية.')], [T('استفد في ثوانٍ'), T('واجهات كبيرة وواضحة وخطوات قليلة.')]]),
          IMP([['♿', T('شمول'), T('تباين عالٍ وتكبير للخط وتنقّل بالكيبورد وتوافق مع قارئ الشاشة.')], ['🔒', T('خصوصية'), T('لا حسابات ولا خوادم، وكل شيء يعمل داخل متصفحك.')], ['🤝', T('مجتمع أقوى'), T('أدوات تحمي وتوعّي وتقرّب الناس من بعضهم.')]]),
        ],
      },
      sign: {
        hook: T('الصمت ليس عجزًا.. الحاجز الحقيقي أننا لا نعرف كيف نُصغي بأعيننا'),
        panels: [
          P(T('تخيّل أنك في صيدلية أو عيادة وتريد أن تقول «أحتاج مساعدة»، لكن لا أحد حولك يفهم إشارتك. هذا الموقف يعيشه كثير من الصم، ليس لأنهم بلا لغة، بل لأن من حولهم لا يعرفونها.')) +
            P(T('«مترجم الإشارة» محاولة لبناء جسر صغير: إشارة تُرى، فتتحول إلى كلمة تُقرأ وتُسمع.')) +
            Q(T('حين نفهم بعضنا، يصير العالم أقرب.')),
          UL([T('يقدّر الاتحاد العالمي للصم أن نحو 70 مليون أصم حول العالم يستخدمون لغات الإشارة.'), T('المترجمون المتخصصون قليلون وغير متاحين في كل مكان ولا في كل وقت.'), T('في المواقف العاجلة (طبيب، بنك، مواصلات) قد لا يوجد من يفهم الإشارة.'), T('الكتابة ليست دائمًا حلًا، فلغة الإشارة لها قواعدها الخاصة المختلفة عن لغة الكتابة.')]),
          P(T('نستخدم كاميرا جهازك ونموذجًا للتعرف على اليد يرصد 21 نقطة فيها، ثم نحوّل شكل الأصابع إلى كلمة تُضاف للجملة وتُنطق بصوت عالٍ.')) +
            OL([[T('شغّل الكاميرا'), T('أظهر يدًا واحدة أمام الكاميرا في مكان مضاء.')], [T('ثبّت الإشارة'), T('لحظة قصيرة حتى يمتلئ المؤشر الأخضر.')], [T('اقرأ واسمع'), T('تظهر الكلمة في الجملة ويمكنك نطقها أو نسخها.')]]) +
            P(T('<strong>ما يميّزه:</strong> يعمل من المتصفح بلا تطبيق ولا حساب، والفيديو لا يغادر جهازك.')),
          IMP([['🧏', T('للصم وضعاف السمع'), T('استقلالية أكبر في المواقف اليومية.')], ['👨‍👩‍👧', T('للأسرة والأصدقاء'), T('بداية سهلة لتعلّم الإشارات الأساسية.')], ['🏥', T('للمؤسسات'), T('استقبال أكثر شمولًا في العيادات والبنوك والمدارس.')]]) +
            NOTE(T('<strong>بصدق:</strong> هذه نسخة تجريبية تتعرف بالكاميرا على 21 إشارة عملية مبسّطة (منها 3 بكلتا اليدين)، وتضيف عشرات العبارات الجاهزة بالضغط على البطاقات. وهي مصمّمة لتتوسع بإضافة إشارات جديدة أو بنموذج تعلّم آلي مدرّب على لغة الإشارة العربية.')),
        ],
      },
      waste: {
        hook: T('ما نرميه اليوم يعود إلينا غدًا.. في هوائنا وأرضنا وطعامنا'),
        panels: [
          P(T('في كل بيت سلة مهملات، وفي هذه السلة أشياء كثيرة كان يمكن أن تبدأ حياة جديدة: ورقة تصير ورقة، وقشر الخضار يصير سمادًا، وزجاجة تصير مزهرية.')) +
            P(T('لكن أغلبنا يرمي كل شيء معًا لأننا ببساطة لا نعرف: أين نضع هذا؟')) +
            Q(T('طفل يتعلّم الفرز اليوم يحمي مدينته غدًا.')),
          UL([T('الناس يحتارون بين حاويات كثيرة ولا يجدون إجابة سريعة بالعربية.'), T('الخلط بين الأنواع قد يُفسد دفعة كاملة قابلة للتدوير.'), T('مواد خطرة (بطاريات، زيوت، أدوية منتهية) تُرمى مع القمامة العادية.'), T('يُهدَر ما يمكن إعادة استخدامه أو تحويله إلى سماد.')]),
          P(T('اكتب اسم أي مخلّف فتعرف فورًا <strong>أين تضعه</strong>، و<strong>كيف تجهّزه</strong>، وما <strong>البديل الذكي عن الرمي</strong>.')) +
            OL([[T('ابحث'), T('اكتب الاسم أو اختر الفئة.')], [T('جهّز'), T('اشطف أو افرد أو افصل حسب الإرشاد.')], [T('ضع أو أعد الاستخدام'), T('الحاوية الصحيحة أو فكرة لإعادة الاستخدام.')]]) +
            P(T('<strong>ما يميّزه:</strong> «تحدّي الفرز» يحوّل التعلّم إلى لعبة ممتعة للأطفال والكبار.')),
          IMP([['🏠', T('للأسرة'), T('عادة يومية بسيطة تقلّل ما يُرمى.')], ['🏫', T('للمدارس'), T('نشاط تفاعلي لتعليم الأطفال حماية البيئة.')], ['🌱', T('للبيئة'), T('مخلفات أقل في المقالب وموارد أكثر تعود للاستخدام.')]]) +
            NOTE(T('<strong>تنبيه:</strong> أسماء الحاويات وألوانها إرشادية وتختلف من منطقة لأخرى، فتأكد من نظام الجمع في حيّك.')),
        ],
      },
      meds: {
        hook: T('جرعة منسيّة قد تكون الفرق بين يوم عادي ويوم صعب'),
        panels: [
          P(T('كم مرة سألتَ أحد والديك: «هل أخذت دواءك؟». السؤال يحمل حبًّا وقلقًا في آن واحد، لكنك لا تستطيع أن تكون بجانبهم في كل موعد.')) +
            P(T('هذه الأداة تحاول أن تكون ذلك الصوت اللطيف الذي يقول في الوقت المناسب: «حان موعد دوائك».')) +
            Q(T('الاهتمام الصغير في وقته يصنع فرقًا كبيرًا.')),
          UL([T('تشير تقارير لمنظمة الصحة العالمية إلى أن نحو نصف المرضى الذين يتناولون علاجًا طويل الأمد لا يلتزمون به كما وُصف.'), T('تعدّد الأدوية والمواعيد يربك كبار السن.'), T('كثير من التطبيقات معقدة، بخط صغير، وتتطلب حسابًا.'), T('نسيان الجرعات قد يضعف أثر العلاج.')]),
          P(T('واجهة <strong>كبيرة وواضحة</strong> تذكّرك بالصوت والنطق والإشعار، وتسجّل التزامك بضغطة واحدة.')) +
            OL([[T('أضف دواءك'), T('الاسم والجرعة ومواعيد اليوم.')], [T('استقبل التذكير'), T('صوت ونطق وإشعار في الموعد.')], [T('اضغط «تناولته»'), T('وتابع التزامك خلال الأسبوع.')]]) +
            P(T('<strong>ما يميّزه:</strong> بلا حساب ولا خوادم، وبياناتك تبقى على جهازك.')),
          IMP([['🧓', T('لكبار السن'), T('استقلالية وثقة في إدارة أدويتهم.')], ['💞', T('للأسرة'), T('طمأنينة بأن الدواء لن يُنسى.')], ['📈', T('للالتزام العلاجي'), T('متابعة واضحة تشجّع على الاستمرار.')]]) +
            NOTE(T('<strong>تنبيه طبي:</strong> الأداة للتذكير فقط، ولا تغني عن استشارة الطبيب أو الصيدلي.')),
        ],
      },
    });

    function renderStories() {
      const STORIES = getStories();
      $$('[data-story]').forEach((box) => {
        const key = box.dataset.story, s = STORIES[key];
        if (!s) return;
        box.innerHTML = `
          <div class="story-head"><p class="story-kicker">${T("فكرة المشروع")}</p><h2 class="story-title" id="st-${key}">${s.hook}</h2></div>
          <div class="story-tabs" role="tablist" aria-label="${esc(T('شرح الفكرة'))}">
            ${TABS.map((t, i) => `<button type="button" class="story-tab" role="tab" id="stab-${key}-${i}" aria-controls="span-${key}-${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${T(t)}</button>`).join('')}
          </div>
          ${s.panels.map((html, i) => `<div class="story-panel" role="tabpanel" id="span-${key}-${i}" aria-labelledby="stab-${key}-${i}" tabindex="0"${i === 0 ? '' : ' hidden'}>${html}</div>`).join('')}`;
        box.setAttribute('role', 'region');
        box.setAttribute('aria-labelledby', 'st-' + key);
        const tabs = $$('[role="tab"]', box), panels = $$('[role="tabpanel"]', box);
        const select = (i, focus) => {
          box.dataset.tab = i;
          tabs.forEach((t, j) => { t.setAttribute('aria-selected', String(i === j)); t.tabIndex = i === j ? 0 : -1; panels[j].hidden = i !== j; });
          if (focus) tabs[i].focus();
        };
        tabs.forEach((t, i) => {
          t.addEventListener('click', () => select(i));
          t.addEventListener('keydown', (e) => {
            const n = tabs.length;
            let k = null;
            const rtl = dirOf(lang) === 'rtl';
            if (e.key === (rtl ? 'ArrowLeft' : 'ArrowRight')) k = (i + 1) % n;
            else if (e.key === (rtl ? 'ArrowRight' : 'ArrowLeft')) k = (i - 1 + n) % n;
            else if (e.key === 'Home') k = 0;
            else if (e.key === 'End') k = n - 1;
            if (k !== null) { e.preventDefault(); select(k, true); }
          });
        });
        select(+box.dataset.tab || 0);
      });
    }

    function setLang(code) {
      if (!LANG_LIST.some(([c]) => c === code)) return;
      lang = code; prefs.lang = code;
      root.lang = code; root.dir = dirOf(code);
      $('#lang-select').value = code;
      translateDom();
      applyPrefs();
      setTitle();
      Sign.relang(); Waste.relang(); Meds.relang(); renderStories();
      announce(T('تم تغيير اللغة'));
    }

    /* ---- تثبيت التطبيق (PWA) ---- */
    let installEvt = null;
    const instBtn = $('#install-btn');
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; instBtn.hidden = false; });
    instBtn.addEventListener('click', async () => {
      if (!installEvt) return;
      installEvt.prompt();
      try { await installEvt.userChoice; } catch (e) { /* تجاهل */ }
      installEvt = null; instBtn.hidden = true;
    });
    window.addEventListener('appinstalled', () => { instBtn.hidden = true; });
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});

    /* ===================== التشغيل ===================== */
    const langSel = $('#lang-select');
    langSel.innerHTML = LANG_LIST.map(([c, n]) => `<option value="${c}">${n}</option>`).join('');
    langSel.value = lang;
    langSel.addEventListener('change', () => setLang(langSel.value));
    root.lang = lang; root.dir = dirOf(lang);
    translateDom();
    applyPrefs();
    renderStories();
    route();
  })();
}
