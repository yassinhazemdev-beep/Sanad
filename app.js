'use strict';
/* ============================================================
   سند — المنطق
   الجزء الأول: منطق نقي (قابل للاختبار بدون DOM)
   الجزء الثاني: الواجهة
   ============================================================ */

const Logic = (() => {
  /* ---------- أدوات ---------- */
  const norm = (s) => String(s || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/\s+/g, ' ')
    .trim();

  /* ---------- قاموس الإشارات (تجريبي) ---------- */
  const SIGNS = [
    { id: 'hello', pat: '11111', word: 'مرحباً', emoji: '✋', how: 'افتح كفك بالكامل وأصابعك مفرودة' },
    { id: 'yes', pat: '00000', word: 'نعم', emoji: '✊', how: 'اقبض يدك قبضة مغلقة' },
    { id: 'thanks', pat: '10000', word: 'شكراً', emoji: '👍', how: 'ارفع إبهامك فقط' },
    { id: 'wait', pat: '01000', word: 'لحظة من فضلك', emoji: '☝️', how: 'ارفع السبابة فقط' },
    { id: 'peace', pat: '01100', word: 'سلام', emoji: '✌️', how: 'ارفع السبابة والوسطى على شكل V' },
    { id: 'call', pat: '10001', word: 'اتصل بي', emoji: '🤙', how: 'افرد الإبهام والخنصر فقط' },
    { id: 'love', pat: '11001', word: 'أحبك', emoji: '🤟', how: 'افرد الإبهام والسبابة والخنصر' },
    { id: 'help', pat: '01110', word: 'أحتاج مساعدة', emoji: '🆘', how: 'ارفع السبابة والوسطى والبنصر' },
  ];

  /* تحويل معالم اليد (21 نقطة من MediaPipe) إلى نمط أصابع: إبهام، سبابة، وسطى، بنصر، خنصر */
  function fingerPattern(lm) {
    if (!lm || lm.length < 21) return null;
    const d = (a, b) => Math.hypot(lm[a].x - lm[b].x, lm[a].y - lm[b].y);
    const palm = d(0, 9);
    if (!palm || palm < 0.05) return null; // اليد بعيدة أو غير واضحة
    const ext = (tip, pip) => d(tip, 0) > d(pip, 0) * 1.15;
    const thumb = d(4, 5) > palm * 0.6;
    return [thumb, ext(8, 6), ext(12, 10), ext(16, 14), ext(20, 18)].map((b) => (b ? '1' : '0')).join('');
  }
  const signFor = (pattern) => SIGNS.find((s) => s.pat === pattern) || null;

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

  function searchWaste(q, cat) {
    const nq = norm(q);
    return WASTE.filter((w) => (cat === 'all' || w.cat === cat) &&
      (!nq || norm(w.name).includes(nq) || norm(CATS[w.cat].n).includes(nq) || norm(w.how).includes(nq)));
  }

  /* ---------- فاحص الروابط والرسائل ---------- */
  const URL_RE = /(?:https?:\/\/|www\.)[^\s<>"'«»،؛]+|\b(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:com|net|org|info|biz|xyz|top|click|link|site|online|shop|live|vip|club|icu|buzz|cc|me|co|app|tk|ml|ga|cf|gq|work|loan|zip|eg|ly|gl|is|to|ru|cn)\b(?:\/[^\s<>"'«»،؛]*)?/gi;

  const SHORTENERS = ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'cutt.ly', 'rb.gy', 'is.gd', 'ow.ly', 'shorturl.at', 'tiny.cc', 'rebrand.ly', 'bit.do', 'buff.ly'];
  const BAD_TLDS = ['xyz', 'top', 'click', 'link', 'tk', 'ml', 'ga', 'cf', 'gq', 'work', 'loan', 'zip', 'icu', 'buzz', 'vip', 'cn', 'ru'];
  const SLD = new Set(['com', 'net', 'org', 'gov', 'edu', 'co', 'ac']);
  const BRANDS = [
    ['paypal', ['paypal.com', 'paypal.me']],
    ['vodafone', ['vodafone.com', 'vodafone.com.eg']],
    ['etisalat', ['etisalat.eg', 'etisalat.com', 'eand.com', 'etisalat.ae']],
    ['fawry', ['fawry.com', 'fawrypay.com']],
    ['instapay', ['instapay.eg', 'ipn.eg']],
    ['facebook', ['facebook.com', 'fb.com', 'fb.me', 'messenger.com']],
    ['instagram', ['instagram.com']],
    ['whatsapp', ['whatsapp.com', 'whatsapp.net', 'wa.me']],
    ['google', ['google.com', 'google.com.eg', 'gstatic.com', 'googleapis.com', 'goo.gl', 'youtube.com']],
    ['apple', ['apple.com', 'icloud.com']],
    ['icloud', ['icloud.com', 'apple.com']],
    ['microsoft', ['microsoft.com', 'live.com', 'office.com', 'microsoftonline.com']],
    ['amazon', ['amazon.com', 'amazon.eg', 'amazon.ae', 'amazon.sa', 'amazonaws.com']],
    ['netflix', ['netflix.com']],
    ['aramex', ['aramex.com']],
    ['fedex', ['fedex.com']],
    ['telegram', ['telegram.org', 't.me', 'telegram.me']],
    ['tiktok', ['tiktok.com']],
    ['binance', ['binance.com']],
    ['banquemisr', ['banquemisr.com']],
  ];
  const PATH_WORDS = ['login', 'signin', 'verify', 'update', 'secure', 'account', 'confirm', 'password', 'bank', 'wallet'];

  const K = (arr) => arr.map(norm);
  const TEXT_RULES = [
    { id: 'cred', pts: 35, sev: 'high', title: 'يطلب بيانات سرية', why: 'الجهات الرسمية لا تطلب كلمة المرور أو كود التحقق أو بيانات البطاقة عبر رسالة.',
      words: K(['كلمه المرور', 'كلمه السر', 'الرقم السري', 'رمز التحقق', 'كود التحقق', 'otp', 'cvv', 'رقم البطاقه', 'الرقم القومي', 'باسورد', 'password', 'verification code', 'card number', 'pin code']) },
    { id: 'urgency', pts: 15, sev: 'med', title: 'أسلوب استعجال وتهديد', why: 'المحتال يستعجلك حتى لا تفكر أو تتحقق.',
      words: K(['عاجل', 'فورا', 'حالا', 'اخر فرصه', 'خلال 24 ساعه', 'سيتم ايقاف', 'سيتم حظر', 'سيتم تعليق', 'تم ايقاف', 'تم تعليق', 'تم حظر', 'urgent', 'immediately', 'suspended', 'final notice', 'last chance', 'within 24 hours']) },
    { id: 'prize', pts: 25, sev: 'med', title: 'جائزة أو ربح غير متوقع', why: 'الجوائز التي لم تشارك فيها غالباً خدعة لسرقة بياناتك أو أموالك.',
      words: K(['ربحت', 'مبروك', 'جائزه', 'هديه مجانيه', 'you won', 'winner', 'free gift', 'congratulations', 'claim your prize']) },
    { id: 'click', pts: 15, sev: 'med', title: 'يدفعك للضغط على رابط أو تحديث بياناتك', why: 'الرسائل الموثوقة لا تطلب منك تحديث بياناتك عبر رابط.',
      words: K(['اضغط هنا', 'اضغط علي الرابط', 'انقر هنا', 'click here', 'tap the link', 'تحديث بياناتك', 'تحديث حسابك', 'حدث بياناتك', 'verify your', 'confirm your']) },
    { id: 'money', pts: 15, sev: 'med', title: 'يطلب تحويل أموال أو رسوماً', why: 'طلب رسوم مسبقة أو تحويل عبر محافظ أو بطاقات شحن علامة احتيال شائعة.',
      words: K(['تحويل مبلغ', 'حول مبلغ', 'فودافون كاش', 'انستاباي', 'محفظه الكترونيه', 'western union', 'gift card', 'بطاقه شحن', 'bitcoin', 'usdt', 'رسوم التوصيل', 'رسوم شحن', 'رسوم جمركيه']) },
    { id: 'jobs', pts: 20, sev: 'med', title: 'وعود بربح سريع أو عمل سهل', why: 'الأرباح المضمونة والسريعة غالباً وهمية.',
      words: K(['ربح يومي', 'دخل اضافي', 'اعمل من المنزل', 'قرض فوري', 'بدون ضمانات', 'ارباح مضمونه', 'work from home', 'guaranteed profit']) },
    { id: 'auth', pts: 10, sev: 'low', title: 'ينتحل صفة جهة رسمية أو شركة شحن', why: 'تحقق من الجهة عبر موقعها الرسمي أو رقمها المعروف، وليس عبر الرسالة.',
      words: K(['البنك المركزي', 'النيابه', 'الجمارك', 'شركه الشحن', 'طردك', 'تم تسليم طرد', 'غرامه مروريه']) },
  ];

  function registrable(host) {
    const p = host.split('.');
    if (p.length <= 2) return host;
    const last = p[p.length - 1];
    const sld = p[p.length - 2];
    if (last.length === 2 && SLD.has(sld)) return p.slice(-3).join('.');
    return p.slice(-2).join('.');
  }

  function extractUrls(text) {
    const found = (String(text).match(URL_RE) || []).map((u) => u.replace(/[.,;:!?)\]]+$/, ''));
    return [...new Set(found)];
  }

  function parseUrl(raw) {
    const explicit = /^https?:\/\//i.test(raw);
    try {
      const url = new URL(explicit ? raw : 'http://' + raw);
      return { raw, explicit, protocol: url.protocol, host: url.hostname.toLowerCase().replace(/^www\./, ''), url };
    } catch (e) { return null; }
  }

  function analyze(text) {
    const findings = [];
    let score = 0;
    const add = (pts, sev, title, why) => { score += pts; findings.push({ sev, title, why }); };
    const t = norm(text);
    const urls = extractUrls(text);
    let urlFlagged = false;

    urls.forEach((raw) => {
      const p = parseUrl(raw);
      if (!p) return;
      const { host, url } = p;
      const label = host;
      const before = findings.length;

      if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) add(40, 'high', `الرابط يستخدم رقم IP بدل اسم موقع (${label})`, 'المواقع الحقيقية تستخدم أسماء نطاقات واضحة، واستخدام IP علامة شائعة للاحتيال.');
      if (url.username || url.password) add(30, 'high', 'الرابط يحتوي على @ أو بيانات دخول مخفية', 'تُستخدم لإخفاء الوجهة الحقيقية خلف اسم يبدو موثوقاً.');
      if (host.includes('xn--')) add(30, 'high', `نطاق بحروف مموّهة (${label})`, 'قد يبدو مطابقاً لموقع معروف لكنه يستخدم حروفاً مشابهة من لغات أخرى.');
      if (SHORTENERS.includes(host)) add(25, 'med', `رابط مختصر (${label})`, 'الاختصار يخفي الوجهة الحقيقية. لا تفتحه قبل معرفة المرسل.');
      const tld = host.split('.').pop();
      if (BAD_TLDS.includes(tld)) add(20, 'med', `امتداد نطاق شائع في الاحتيال (.${tld})`, 'بعض الامتدادات الرخيصة تُستخدم كثيراً في المواقع الوهمية.');
      const reg = registrable(host);
      const subs = host.split('.').length - reg.split('.').length;
      if (subs >= 3) add(15, 'med', 'عدد كبير من النطاقات الفرعية', 'يُستخدم لإخفاء اسم الموقع الحقيقي في آخر الرابط.');
      if ((host.match(/-/g) || []).length >= 3) add(10, 'low', 'اسم الموقع يحتوي على شرطات كثيرة', 'المواقع الحقيقية نادراً ما تستخدم أسماء طويلة بشرطات.');
      if (p.explicit && p.protocol === 'http:') add(15, 'med', 'الرابط غير مشفّر (HTTP)', 'لا تُدخل بيانات حساسة في موقع غير مشفّر.');
      if (raw.length > 100) add(8, 'low', 'رابط طويل جداً', 'الروابط الطويلة تخفي المقصد الحقيقي.');

      const leet = host.replace(/0/g, 'o').replace(/1/g, 'l').replace(/3/g, 'e').replace(/5/g, 's').replace(/rn/g, 'm');
      let brandHit = false;
      BRANDS.forEach(([brand, official]) => {
        if (brandHit) return;
        if (host.includes(brand) || leet.includes(brand)) {
          const ok = official.some((d) => host === d || host.endsWith('.' + d));
          if (!ok) {
            brandHit = true;
            add(40, 'high', `الرابط يذكر اسم «${brand}» لكنه ليس موقعه الرسمي المعروف (${label})`, 'انتحال أسماء الشركات من أشهر أساليب التصيّد. افتح الموقع الرسمي بنفسك من المتصفح أو التطبيق.');
          }
        }
      });

      if (!brandHit) {
        const pathStr = norm(url.pathname + url.search);
        const hit = PATH_WORDS.filter((w) => pathStr.includes(w));
        if (hit.length && findings.length > before) add(8, 'low', 'الرابط يطلب تسجيل دخول أو تحديث بيانات', 'مع وجود علامات أخرى، هذا يزيد احتمال أنه صفحة تصيّد.');
      }
      if (findings.length > before) urlFlagged = true;
    });

    const hasText = [];
    TEXT_RULES.forEach((r) => {
      const hits = [...new Set(r.words.filter((w) => t.includes(w)))];
      if (hits.length) {
        hasText.push(r.id);
        add(r.pts, r.sev, r.title, `${r.why} (وجدنا: ${hits.slice(0, 3).map((h) => '«' + h + '»').join('، ')})`);
      }
    });
    if (((String(text).match(/!/g) || []).length) >= 3) add(5, 'low', 'علامات تعجب كثيرة', 'المبالغة في التنبيه أسلوب لإثارة القلق.');
    if (urls.length && (hasText.includes('cred') || hasText.includes('urgency'))) add(10, 'high', 'رابط مع استعجال أو طلب بيانات', 'اجتماع الرابط مع الضغط النفسي هو النمط الأشهر للنصب.');

    score = Math.min(100, score);
    const level = score >= 55 ? 'high' : score >= 25 ? 'mid' : 'low';
    return { score, level, findings, urls, urlFlagged };
  }

  return { norm, SIGNS, signFor, fingerPattern, CATS, WASTE, searchWaste, analyze, extractUrls, registrable };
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
    function speak(text) {
      if (!('speechSynthesis' in window)) return false;
      try {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'ar-SA';
        u.rate = 0.95;
        const v = speechSynthesis.getVoices().find((x) => x.lang && x.lang.toLowerCase().startsWith('ar'));
        if (v) u.voice = v;
        speechSynthesis.speak(u);
        return true;
      } catch (e) { return false; }
    }

    /* ===================== الإعدادات ===================== */
    const prefs = Object.assign({ theme: 'auto', scale: 1, motion: false, voice: true, sound: true }, store.get('prefs', {}));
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
        tt.setAttribute('aria-label', isDark ? 'العودة إلى الوضع الفاتح' : 'تفعيل الوضع الداكن');
        tt.title = isDark ? 'الوضع الفاتح' : 'الوضع الداكن';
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
      announce(prefs.theme === 'dark' ? 'تم تفعيل الوضع الداكن' : 'تم تفعيل الوضع الفاتح');
    });
    $$('input[name="theme"]').forEach((r) => r.addEventListener('change', () => { prefs.theme = r.value; applyPrefs(); }));
    $('#f-inc').addEventListener('click', () => { prefs.scale = Math.min(1.6, +(prefs.scale + 0.125).toFixed(3)); applyPrefs(); });
    $('#f-dec').addEventListener('click', () => { prefs.scale = Math.max(0.875, +(prefs.scale - 0.125).toFixed(3)); applyPrefs(); });
    $('#f-reset').addEventListener('click', () => { prefs.scale = 1; applyPrefs(); });
    $('#t-motion').addEventListener('change', (e) => { prefs.motion = e.target.checked; applyPrefs(); });
    $('#t-voice').addEventListener('change', (e) => { prefs.voice = e.target.checked; applyPrefs(); });
    $('#t-sound').addEventListener('change', (e) => { prefs.sound = e.target.checked; applyPrefs(); });

    /* ===================== الراوتر ===================== */
    const ROUTES = { home: 'الرئيسية', sign: 'مترجم الإشارة', waste: 'دليل الفرز', scam: 'فاحص النصب', meds: 'مواعيد الدواء' };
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
      document.title = (r === 'home' ? '' : ROUTES[r] + ' — ') + 'سند — منصة خدمات مجتمعية متاحة للجميع';
      if (r !== 'sign') Sign.stop();
      if (r === 'meds') Meds.render();
      window.scrollTo({ top: 0, behavior: root.getAttribute('data-motion') === 'reduced' ? 'auto' : 'smooth' });
      if (!firstRoute) {
        const h = $('h1', $(`.view[data-route="${r}"]`));
        if (h) h.focus({ preventScroll: true });
        announce('تم الانتقال إلى ' + ROUTES[r]);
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

      const setStatus = (msg, err) => { statusEl.textContent = msg; statusEl.classList.toggle('err', !!err); };

      function renderSentence() {
        sentEl.textContent = words.join(' ');
      }
      function addWord(w, quiet) {
        words.push(w);
        renderSentence();
        sentEl.classList.remove('pop'); void sentEl.offsetWidth; sentEl.classList.add('pop');
        if (!quiet) { announce('أُضيفت الكلمة: ' + w); if (navigator.vibrate) navigator.vibrate(40); }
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
        hands.setOptions({ maxNumHands: 1, modelComplexity: 1, minDetectionConfidence: 0.7, minTrackingConfidence: 0.6 });
        hands.onResults(onResults);
      }

      function resetDetect() {
        cand = null; count = 0; dFill.style.width = '0';
        dEmoji.textContent = '🖐️'; dWord.textContent = running ? 'ضع يدك أمام الكاميرا' : 'الكاميرا متوقفة';
      }

      function onResults(res) {
        if (!running) return;
        if (video.videoWidth && canvas.width !== video.videoWidth) { canvas.width = video.videoWidth; canvas.height = video.videoHeight; }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const lm = res.multiHandLandmarks && res.multiHandLandmarks[0];
        if (!lm) { resetDetect(); return; }

        ctx.lineWidth = Math.max(2, canvas.width / 220);
        ctx.strokeStyle = '#22d3ee';
        CONN.forEach(([a, b]) => {
          ctx.beginPath();
          ctx.moveTo(lm[a].x * canvas.width, lm[a].y * canvas.height);
          ctx.lineTo(lm[b].x * canvas.width, lm[b].y * canvas.height);
          ctx.stroke();
        });
        ctx.fillStyle = '#fff';
        lm.forEach((p) => { ctx.beginPath(); ctx.arc(p.x * canvas.width, p.y * canvas.height, Math.max(3, canvas.width / 190), 0, 7); ctx.fill(); });

        const sign = Logic.signFor(Logic.fingerPattern(lm));
        if (!sign) { cand = null; count = 0; dFill.style.width = '0'; dEmoji.textContent = '🖐️'; dWord.textContent = 'إشارة غير معروفة'; return; }
        dEmoji.textContent = sign.emoji; dWord.textContent = sign.word;
        if (cand === sign.id) count++; else { cand = sign.id; count = 1; }
        dFill.style.width = Math.min(100, (count / HOLD) * 100) + '%';
        if (count >= HOLD) {
          const now = Date.now();
          if (lastWord !== sign.id || now - lastAt > 2200) { addWord(sign.word); lastWord = sign.id; lastAt = now; }
          count = 0;
        }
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
        toggle.textContent = 'إيقاف الكاميرا';
        toggle.disabled = false;
        setStatus('الكاميرا تعمل. أظهر إشارة وثبّتها لحظة.');
        announce('تم تشغيل الكاميرا');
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
        toggle.textContent = 'تشغيل الكاميرا';
        toggle.disabled = false;
        if (!statusEl.classList.contains('err')) setStatus('الكاميرا متوقفة.');
        resetDetect();
      }

      toggle.addEventListener('click', () => { statusEl.classList.remove('err'); running ? stop() : start(); });
      document.addEventListener('visibilitychange', () => { if (document.hidden && running) { stop(); toast('أُوقفت الكاميرا لأنك غادرت الصفحة'); } });

      /* قاموس الإشارات */
      $('#dict').innerHTML = Logic.SIGNS.map((s) => `
        <button type="button" class="sign-card" data-w="${esc(s.word)}" aria-label="${esc(s.word)}: ${esc(s.how)}. اضغط لإضافتها للجملة">
          <span class="e" aria-hidden="true">${s.emoji}</span>
          <span class="w">${esc(s.word)}</span>
          <span class="h">${esc(s.how)}</span>
        </button>`).join('');
      $('#dict').addEventListener('click', (e) => { const b = e.target.closest('.sign-card'); if (b) addWord(b.dataset.w); });

      $('#s-speak').addEventListener('click', () => {
        if (!words.length) { toast('الجملة فارغة'); return; }
        if (!speak(words.join(' '))) toast('متصفحك لا يدعم النطق الصوتي');
      });
      $('#s-back').addEventListener('click', () => { words.pop(); renderSentence(); announce('تم حذف آخر كلمة'); });
      $('#s-clear').addEventListener('click', () => { words = []; renderSentence(); announce('تم مسح الجملة'); });
      $('#s-copy').addEventListener('click', async () => {
        const t = words.join(' ');
        if (!t) { toast('لا يوجد نص لنسخه'); return; }
        try { await navigator.clipboard.writeText(t); toast('تم نسخ الجملة'); }
        catch (e) {
          const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
          try { document.execCommand('copy'); toast('تم نسخ الجملة'); } catch (_) { toast('تعذّر النسخ'); }
          ta.remove();
        }
      });

      return { stop };
    })();

    /* ===================== دليل الفرز ===================== */
    (function Waste() {
      const grid = $('#w-grid'), q = $('#w-q'), chipsEl = $('#w-chips'), countEl = $('#w-count');
      let cat = 'all';

      chipsEl.innerHTML = `<button type="button" class="chip" data-cat="all" aria-pressed="true">الكل</button>` +
        Object.entries(Logic.CATS).map(([k, c]) => `<button type="button" class="chip" data-cat="${k}" aria-pressed="false">${c.i} ${esc(c.n)}</button>`).join('');

      function render() {
        const list = Logic.searchWaste(q.value, cat);
        countEl.textContent = list.length ? `عدد النتائج: ${list.length}` : '';
        if (!list.length) {
          grid.innerHTML = `<div class="card empty" style="grid-column:1/-1"><div class="empty-ic" aria-hidden="true">🔎</div><p>لم نجد «${esc(q.value)}». جرّب كلمة أخرى مثل «بلاستيك» أو «بطارية».</p></div>`;
          return;
        }
        grid.innerHTML = list.map((w) => {
          const c = Logic.CATS[w.cat];
          return `<article class="waste-card" style="--cat:${c.hex}">
            <h3><span class="em" aria-hidden="true">${w.emoji}</span>${esc(w.name)}</h3>
            <span class="bin">${c.i} ${esc(c.bin)}</span>
            <dl>
              <dt>طريقة التجهيز</dt><dd>${esc(w.how)}</dd>
              <dt>♻️ بدل الرمي</dt><dd>${esc(w.reuse)}</dd>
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
      render();

      /* تحدي الفرز */
      let cur = null, score = 0, total = 0, answered = false;
      const qItem = $('#q-item'), qOpts = $('#q-opts'), qFb = $('#q-feedback');
      function newQ() {
        answered = false; qFb.textContent = ''; qFb.className = 'quiz-fb';
        cur = Logic.WASTE[Math.floor(Math.random() * Logic.WASTE.length)];
        const keys = Object.keys(Logic.CATS).filter((k) => k !== cur.cat).sort(() => Math.random() - 0.5).slice(0, 3);
        const opts = [cur.cat, ...keys].sort(() => Math.random() - 0.5);
        qItem.textContent = `${cur.emoji} أين تضع: ${cur.name}؟`;
        qOpts.innerHTML = opts.map((k) => `<button type="button" class="btn" data-k="${k}">${Logic.CATS[k].i} ${esc(Logic.CATS[k].n)}</button>`).join('');
      }
      qOpts.addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b || answered) return;
        answered = true; total++;
        const right = b.dataset.k === cur.cat;
        if (right) score++;
        $$('button', qOpts).forEach((x) => { if (x.dataset.k === cur.cat) x.dataset.state = 'right'; else if (x === b) x.dataset.state = 'wrong'; });
        qFb.className = 'quiz-fb ' + (right ? 'ok' : 'no');
        qFb.textContent = right ? '✔ إجابة صحيحة! أحسنت.' : `✘ الإجابة الصحيحة: ${Logic.CATS[cur.cat].n}. ${cur.how}`;
        $('#q-score').textContent = `النتيجة: ${score} / ${total}`;
      });
      $('#q-next').addEventListener('click', newQ);
      newQ();
    })();

    /* ===================== فاحص النصب ===================== */
    (function Scam() {
      const form = $('#scam-form'), ta = $('#scam-text'), err = $('#scam-err'), out = $('#scam-result');
      const EX = [
        'عاجل! تم إيقاف حسابك في فودافون كاش. اضغط هنا http://vodafone-egypt-verify.top/login لتحديث بياناتك وأرسل كود التحقق خلال 24 ساعة وإلا سيتم حظر الخط!!!',
        'مبروك ربحت جائزة 50,000 جنيه في السحب الأسبوعي! لاستلامها ادفع رسوم التوصيل عبر https://bit.ly/3xYzPrize وأرسل رقم بطاقتك.',
        'شركة الشحن: طردك معلّق بسبب رسوم جمركية صغيرة. ادفعها الآن عبر http://192.168.44.12/pay-parcel لتجنب إلغاء الشحنة.',
        'أهلاً يا أحمد، ده رابط الاجتماع بكرة الساعة 10: https://meet.google.com/abc-defg-hij تقدر تدخل من الموبايل.',
      ];
      const ADVICE = {
        high: ['لا تضغط على أي رابط ولا ترد على الرسالة.', 'لا تشارك كود التحقق أو كلمة المرور أو بيانات البطاقة مع أحد.', 'إن كنت قد أدخلت بياناتك، غيّر كلمة المرور فوراً وتواصل مع البنك أو الجهة.', 'احذف الرسالة وأبلغ عنها كرسالة احتيال.'],
        mid: ['لا تضغط على الرابط قبل التأكد من مصدره.', 'افتح الموقع أو التطبيق الرسمي بنفسك بدل استخدام الرابط.', 'اتصل بالجهة عبر رقمها الرسمي المعروف للتأكد.'],
        low: ['لم نجد علامات واضحة، لكن هذا لا يضمن الأمان.', 'تأكد دائماً من هوية المرسل قبل فتح أي رابط.', 'لا تشارك بياناتك السرية عبر الرسائل.'],
      };
      const META = {
        high: { big: '⛔', t: 'خطر: احتمال نصب مرتفع', s: 'تحمل الرسالة علامات قوية للاحتيال.' },
        mid: { big: '⚠️', t: 'مشبوه: تعامل بحذر', s: 'توجد علامات تستدعي التحقق قبل أي خطوة.' },
        low: { big: '✅', t: 'لا مؤشرات واضحة', s: 'لم نكتشف علامات شائعة، لكن ابقَ حذراً.' },
      };
      const SEV = { high: 'خطير', med: 'تنبيه', low: 'ملاحظة' };

      function show(res) {
        const m = META[res.level];
        const items = res.findings.length
          ? res.findings.map((f) => `<li class="${f.sev}"><span class="sev">[${SEV[f.sev]}]</span><strong>${esc(f.title)}</strong><span class="why">${esc(f.why)}</span></li>`).join('')
          : `<li class="low"><strong>لا توجد علامات شائعة للنصب</strong><span class="why">هذا لا يعني أن الرسالة آمنة بالضرورة؛ ابقَ حذراً.</span></li>`;
        out.innerHTML = `
          <div class="verdict ${res.level}"><span class="big" aria-hidden="true">${m.big}</span><div><h2>${m.t}</h2><p>${m.s}</p></div></div>
          <div class="meter" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${res.score}" aria-label="درجة الخطورة"><div class="meter-fill ${res.level}" style="width:0"></div></div>
          <div class="meter-label"><span>آمن</span><strong>درجة الخطورة: ${res.score} من 100</strong><span>خطير</span></div>
          ${res.urls.length ? `<p class="small muted">الروابط المكتشفة:</p><div class="urls">${res.urls.map(esc).join('<br>')}</div>` : ''}
          <h3 class="h3">ما وجدناه</h3>
          <ul class="findings">${items}</ul>
          <div class="advice"><h3>ماذا تفعل الآن؟</h3><ul>${ADVICE[res.level].map((a) => `<li>${esc(a)}</li>`).join('')}</ul></div>
          <p class="small muted" style="margin-top:.8rem">الفحص يعتمد على قواعد إرشادية ولا يفتح الرابط، فلا يغني عن حذرك الشخصي.</p>`;
        requestAnimationFrame(() => { const f = $('.meter-fill', out); if (f) f.style.width = Math.max(res.score, 3) + '%'; });
        announce(`${m.t}. درجة الخطورة ${res.score} من 100`);
      }

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const v = ta.value.trim();
        if (!v) { err.textContent = 'من فضلك الصق رسالة أو رابطاً أولاً.'; ta.setAttribute('aria-invalid', 'true'); ta.focus(); return; }
        err.textContent = ''; ta.removeAttribute('aria-invalid');
        show(Logic.analyze(v));
        if (window.matchMedia('(max-width: 62rem)').matches) out.scrollIntoView({ behavior: root.getAttribute('data-motion') === 'reduced' ? 'auto' : 'smooth', block: 'start' });
      });
      $('#scam-clear').addEventListener('click', () => {
        ta.value = ''; err.textContent = ''; ta.removeAttribute('aria-invalid');
        out.innerHTML = '<div class="empty"><div class="empty-ic" aria-hidden="true">🛡️</div><p>ستظهر نتيجة الفحص هنا.</p></div>';
        ta.focus();
      });
      $$('[data-ex]').forEach((b) => b.addEventListener('click', () => { ta.value = EX[+b.dataset.ex]; err.textContent = ''; ta.removeAttribute('aria-invalid'); form.requestSubmit(); }));
    })();

    /* ===================== مواعيد الدواء ===================== */
    const Meds = (() => {
      let meds = store.get('meds', []);
      let log = store.get('log', {});
      const alerts = {};
      let editing = null;
      let formTimes = [];
      let audioCtx = null;

      const FOOD = { any: 'في أي وقت', before: 'قبل الأكل', with: 'مع الأكل', after: 'بعد الأكل' };
      const dateKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
      const nowMin = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
      const fmt = (t) => { const [h, m] = t.split(':').map(Number); const h12 = h % 12 || 12; return `${h12}:${String(m).padStart(2, '0')} ${h < 12 ? 'ص' : 'م'}`; };
      const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const save = () => { store.set('meds', meds); store.set('log', log); };
      function human(min) {
        if (min < 1) return 'الآن';
        const h = Math.floor(min / 60), m = min % 60, p = [];
        if (h) p.push(h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : h <= 10 ? `${h} ساعات` : `${h} ساعة`);
        if (m) p.push(m === 1 ? 'دقيقة' : m === 2 ? 'دقيقتين' : m <= 10 ? `${m} دقائق` : `${m} دقيقة`);
        return p.join(' و');
      }

      function doses() {
        const l = [];
        meds.forEach((m) => m.times.forEach((t) => l.push({ key: m.id + '|' + t, med: m, time: t })));
        return l.sort((a, b) => toMin(a.time) - toMin(b.time));
      }
      function statusOf(d, dk) {
        const s = (log[dk] || {})[d.key];
        if (s) return s;
        if (dk < dateKey()) return 'missed';
        const diff = nowMin() - toMin(d.time);
        if (diff < 0) return 'upcoming';
        return diff <= 30 ? 'due' : 'late';
      }
      function mark(key, val) {
        const dk = dateKey();
        log[dk] = log[dk] || {};
        if (val) log[dk][key] = val; else delete log[dk][key];
        save(); render();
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
          el.setAttribute('role', 'alert');
          el.innerHTML = `
            <h2>${d.med.kind || '💊'} حان موعد دوائك</h2>
            <p><strong>${esc(d.med.name)}</strong>${d.med.dose ? ' — ' + esc(d.med.dose) : ''} (${esc(FOOD[d.med.food] || '')})</p>
            <div class="row">
              <button type="button" class="btn btn-ok btn-lg" data-a="take">✔ تناولته</button>
              <button type="button" class="btn" data-a="snooze">⏰ ذكّرني بعد 10 دقائق</button>
              <button type="button" class="btn btn-outline" data-a="skip">تخطي</button>
            </div>`;
          el.addEventListener('click', (e) => {
            const b = e.target.closest('button'); if (!b) return;
            const a = b.dataset.a;
            if (real) {
              if (a === 'take') mark(d.key, 'taken');
              else if (a === 'skip') mark(d.key, 'skipped');
              else if (alerts[dateKey() + d.key]) alerts[dateKey() + d.key].next = Date.now() + 10 * 60000;
            }
            el.remove();
            if (window.speechSynthesis) window.speechSynthesis.cancel();
          });
          box.appendChild(el);
        }
      }
      function fireAlert(d, id, real = true) {
        showAlert(d, id, real);
        beep();
        const msg = `حان موعد دواء ${d.med.name}${d.med.dose ? '، الجرعة ' + d.med.dose : ''}`;
        if (prefs.voice) speak(msg);
        try {
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('حان موعد الدواء', { body: msg, tag: id, lang: 'ar', dir: 'rtl', requireInteraction: true });
          }
        } catch (e) { /* الإشعارات غير متاحة */ }
      }
      function syncAlerts() {
        $$('.g-alert').forEach((el) => {
          const id = el.id.replace('al-', '');
          if (!id.startsWith('test')) {
            const dk = dateKey();
            const done = Object.keys(log[dk] || {}).some((k) => id === dk + k);
            if (done) el.remove();
          }
        });
      }
      function tick() {
        const dk = dateKey(), now = Date.now(), nm = nowMin();
        doses().forEach((d) => {
          const st = statusOf(d, dk);
          const age = nm - toMin(d.time);
          if ((st === 'due' || st === 'late') && age <= 90) {
            const id = dk + d.key;
            const a = alerts[id] || (alerts[id] = { n: 0, next: 0 });
            if (a.n < 4 && now >= a.next) { a.n++; a.next = now + 10 * 60000; fireAlert(d, id); }
          }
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
          card.innerHTML = `<span class="ico" aria-hidden="true">💊</span><div><h2>لا توجد أدوية بعد</h2><p>أضف دواءك الأول من النموذج، أو جرّب بيانات تجريبية.</p></div><button type="button" class="btn btn-primary" id="load-sample">تحميل أمثلة تجريبية</button>`;
          return;
        }
        const pending = all.filter((d) => !(log[dk] || {})[d.key]);
        if (!pending.length) {
          card.className = 'card next-card done';
          card.innerHTML = `<span class="ico" aria-hidden="true">🎉</span><div><h2>أحسنت! أنهيت جرعات اليوم</h2><p>استمر على هذا الالتزام.</p></div>`;
          return;
        }
        const n = pending[0], st = statusOf(n, dk), diff = toMin(n.time) - nowMin();
        const due = st === 'due' || st === 'late';
        card.className = 'card next-card' + (due ? ' due' : '');
        card.innerHTML = `<span class="ico" aria-hidden="true">${due ? '⏰' : (n.med.kind || '💊')}</span>
          <div><h2>${due ? 'حان موعد: ' : 'الجرعة القادمة: '}${esc(n.med.name)}</h2>
          <p>${fmt(n.time)} — ${due ? (st === 'late' ? 'متأخرة ' + human(-diff) : 'الآن') : 'بعد ' + human(diff)}${n.med.dose ? ' • ' + esc(n.med.dose) : ''}</p></div>
          ${due ? `<button type="button" class="btn btn-ok btn-lg" data-act="taken" data-key="${esc(n.key)}">✔ تناولته</button>` : ''}`;
      }

      function renderToday() {
        const dk = dateKey(), list = doses(), ul = $('#doses');
        $('#today-date').textContent = new Date().toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });
        const taken = list.filter((d) => (log[dk] || {})[d.key] === 'taken').length;
        const pct = list.length ? Math.round((taken / list.length) * 100) : 0;
        $('#prog').setAttribute('aria-valuenow', pct);
        $('#prog-fill').style.width = pct + '%';
        $('#prog-label').textContent = list.length ? `تناولت ${taken} من ${list.length} جرعات اليوم (${pct}%)` : 'لا توجد جرعات مجدولة اليوم.';
        if (!list.length) { ul.innerHTML = '<li class="empty">أضف دواءً ليظهر جدول اليوم هنا.</li>'; return; }
        ul.innerHTML = list.map((d) => {
          const st = statusOf(d, dk);
          const B = {
            taken: '<span class="badge ok">✔ تم التناول</span>',
            skipped: '<span class="badge">⏭ تم التخطي</span>',
            upcoming: '<span class="badge">🕒 قادمة</span>',
            due: '<span class="badge warn">⏰ حان الموعد</span>',
            late: '<span class="badge bad">⚠ متأخرة</span>',
          }[st];
          const acts = (st === 'taken' || st === 'skipped')
            ? `<button type="button" class="btn btn-sm btn-outline" data-act="undo" data-key="${esc(d.key)}">↩ تراجع</button>`
            : `<button type="button" class="btn btn-ok" data-act="taken" data-key="${esc(d.key)}">✔ تناولته</button><button type="button" class="btn btn-sm btn-outline" data-act="skipped" data-key="${esc(d.key)}">تخطي</button>`;
          return `<li class="dose ${st}">
            <div class="t">${fmt(d.time)}</div>
            <div><div class="n">${d.med.kind || '💊'} ${esc(d.med.name)}</div><div class="d">${esc(d.med.dose || '')}${d.med.dose ? ' • ' : ''}${esc(FOOD[d.med.food] || '')}</div>${d.med.notes ? `<div class="d">📝 ${esc(d.med.notes)}</div>` : ''}</div>
            <div class="act">${B}${acts}</div></li>`;
        }).join('');
      }

      function renderBars() {
        const el = $('#bars'), note = $('#bars-note'), all = doses();
        if (!all.length) { el.innerHTML = ''; note.textContent = 'ستظهر الإحصاءات بعد إضافة أدويتك.'; el.setAttribute('aria-label', 'لا توجد بيانات'); return; }
        const days = [];
        for (let i = 6; i >= 0; i--) {
          const d = new Date(); d.setDate(d.getDate() - i);
          const k = dateKey(d), l = log[k] || {};
          const taken = all.filter((x) => l[x.key] === 'taken').length;
          days.push({ day: d.toLocaleDateString('ar-EG', { weekday: 'short' }), pct: Math.round((taken / all.length) * 100) });
        }
        el.innerHTML = days.map((d) => `<div class="bar-col"><span class="bar-pct">${d.pct}%</span><div class="bar-body ${d.pct ? '' : 'zero'}" style="height:${Math.max(d.pct, 2) * 0.8}%"></div><span class="bar-day">${esc(d.day)}</span></div>`).join('');
        el.setAttribute('aria-label', 'نسبة الالتزام: ' + days.map((d) => `${d.day} ${d.pct}%`).join('، '));
        const avg = Math.round(days.reduce((s, d) => s + d.pct, 0) / 7);
        note.textContent = `متوسط التزامك الأسبوعي نحو ${avg}%. الحساب تقريبي ويعتمد على جدول أدويتك الحالي.`;
      }

      function renderList() {
        const ul = $('#med-list');
        if (!meds.length) { ul.innerHTML = '<li class="empty">لم تضف أي دواء بعد.</li>'; return; }
        ul.innerHTML = meds.map((m) => `<li class="med-item">
          <h3>${m.kind || '💊'} ${esc(m.name)}</h3>
          <div class="meta">${esc(m.dose || 'بدون جرعة محددة')} • ${esc(FOOD[m.food] || '')}${m.notes ? ' • ' + esc(m.notes) : ''}</div>
          <div class="times">${m.times.map((t) => `<span>${fmt(t)}</span>`).join('')}</div>
          <div class="row wrap-row"><button type="button" class="btn btn-sm" data-edit="${m.id}">✎ تعديل</button><button type="button" class="btn btn-sm btn-danger" data-del="${m.id}">🗑 حذف</button></div>
        </li>`).join('');
      }

      function render() { renderNext(); renderToday(); renderBars(); renderList(); }

      /* ---- النموذج ---- */
      const f = { name: $('#m-name'), dose: $('#m-dose'), kind: $('#m-kind'), time: $('#m-time'), food: $('#m-food'), notes: $('#m-notes'), err: $('#m-err') };
      function renderFormTimes() {
        const ul = $('#m-times');
        ul.innerHTML = formTimes.map((t) => `<li>${fmt(t)}<button type="button" data-rm="${t}" aria-label="حذف الموعد ${fmt(t)}">✕</button></li>`).join('');
      }
      function addTime() {
        const v = f.time.value;
        if (!v) { f.err.textContent = 'اختر وقتاً أولاً.'; f.time.focus(); return; }
        if (formTimes.includes(v)) { f.err.textContent = 'هذا الموعد مضاف بالفعل.'; return; }
        f.err.textContent = '';
        formTimes.push(v); formTimes.sort((a, b) => toMin(a) - toMin(b));
        f.time.value = ''; renderFormTimes();
      }
      function resetForm() {
        editing = null; formTimes = [];
        $('#med-form').reset(); renderFormTimes();
        f.err.textContent = ''; f.name.removeAttribute('aria-invalid');
        $('#form-title').textContent = 'إضافة دواء'; $('#m-submit').textContent = 'حفظ الدواء'; $('#m-cancel').hidden = true;
      }
      $('#m-add-time').addEventListener('click', addTime);
      f.time.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addTime(); } });
      $('#m-times').addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (b) { formTimes = formTimes.filter((t) => t !== b.dataset.rm); renderFormTimes(); } });
      $('#m-cancel').addEventListener('click', resetForm);

      $('#med-form').addEventListener('submit', (e) => {
        e.preventDefault();
        if (f.time.value && !formTimes.includes(f.time.value)) addTime();
        const name = f.name.value.trim();
        if (!name) { f.err.textContent = 'من فضلك اكتب اسم الدواء.'; f.name.setAttribute('aria-invalid', 'true'); f.name.focus(); return; }
        if (!formTimes.length) { f.err.textContent = 'أضف موعداً واحداً على الأقل.'; f.time.focus(); return; }
        f.name.removeAttribute('aria-invalid'); f.err.textContent = '';
        const rec = { id: editing || uid(), name, dose: f.dose.value.trim(), kind: f.kind.value, times: [...formTimes], food: f.food.value, notes: f.notes.value.trim() };
        if (editing) meds = meds.map((m) => (m.id === editing ? rec : m)); else meds.push(rec);
        save(); render();
        toast(editing ? 'تم حفظ التعديلات' : 'تمت إضافة الدواء');
        announce(editing ? 'تم حفظ التعديلات' : 'تمت إضافة الدواء ' + name);
        resetForm();
      });

      $('#med-list').addEventListener('click', (e) => {
        const ed = e.target.closest('[data-edit]'), del = e.target.closest('[data-del]');
        if (ed) {
          const m = meds.find((x) => x.id === ed.dataset.edit); if (!m) return;
          editing = m.id; formTimes = [...m.times];
          f.name.value = m.name; f.dose.value = m.dose || ''; f.kind.value = m.kind || '💊'; f.food.value = m.food || 'any'; f.notes.value = m.notes || '';
          renderFormTimes();
          $('#form-title').textContent = 'تعديل: ' + m.name; $('#m-submit').textContent = 'حفظ التعديلات'; $('#m-cancel').hidden = false;
          $('#med-form').scrollIntoView({ block: 'center', behavior: root.getAttribute('data-motion') === 'reduced' ? 'auto' : 'smooth' });
          f.name.focus();
        }
        if (del) {
          const m = meds.find((x) => x.id === del.dataset.del);
          if (m && window.confirm(`هل تريد حذف «${m.name}» نهائياً؟`)) {
            meds = meds.filter((x) => x.id !== m.id); save(); render(); toast('تم حذف الدواء'); announce('تم حذف الدواء');
            if (editing === m.id) resetForm();
          }
        }
      });

      const onAct = (e) => {
        const b = e.target.closest('[data-act]'); if (!b) return;
        const a = b.dataset.act;
        if (a === 'undo') mark(b.dataset.key, null); else mark(b.dataset.key, a);
        announce(a === 'taken' ? 'تم تسجيل الجرعة' : a === 'skipped' ? 'تم تخطي الجرعة' : 'تم التراجع');
        if (a === 'taken') toast('✔ أحسنت! تم تسجيل الجرعة');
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
          { id: uid(), name: 'فيتامين د', dose: 'قرص واحد', kind: '💊', times: ['09:00'], food: 'after', notes: '' },
          { id: uid(), name: 'دواء الضغط', dose: 'قرص 5 ملجم', kind: '💊', times: ['08:00', '20:00'], food: 'any', notes: 'في نفس الموعد يومياً' },
          { id: uid(), name: 'تجربة التنبيه', dose: 'جرعة تجريبية', kind: '💧', times: [soon], food: 'any', notes: 'ستظهر بعد دقيقتين تقريباً' },
        ];
        save(); render();
        toast('أضفنا أمثلة، أحدها بعد دقيقتين لتجربة التنبيه');
        announce('تم تحميل أمثلة تجريبية');
      }

      /* ---- الإشعارات ---- */
      function notifStatus() {
        const s = $('#n-status');
        if (!('Notification' in window)) { s.textContent = 'متصفحك لا يدعم إشعارات النظام، سنستخدم التنبيه داخل الصفحة والصوت.'; return; }
        const p = Notification.permission;
        s.textContent = p === 'granted' ? '✔ إشعارات المتصفح مفعّلة.' : p === 'denied' ? 'الإشعارات محظورة. فعّلها من إعدادات الموقع في المتصفح.' : 'الإشعارات غير مفعّلة بعد.';
      }
      $('#n-perm').addEventListener('click', async () => {
        if (!('Notification' in window)) { notifStatus(); return; }
        try { await Notification.requestPermission(); } catch (e) { /* تجاهل */ }
        notifStatus();
      });
      $('#n-test').addEventListener('click', () => {
        const d = { key: 'test', med: { name: 'دواء تجريبي', dose: 'جرعة تجريبية', kind: '💊', food: 'any' } };
        const el = document.getElementById('al-test-' + 'x'); if (el) el.remove();
        fireAlert(d, 'test-x', false);
      });

      /* ---- بدء التشغيل ---- */
      notifStatus();
      render();
      setInterval(tick, 20000);
      setTimeout(tick, 1500);

      return { render };
    })();

    /* ===================== شرح فكرة كل أداة ===================== */
    const P = (t) => `<p class="st-p">${t}</p>`;
    const Q = (t) => `<blockquote class="st-quote">${t}</blockquote>`;
    const UL = (a) => `<ul class="st-list">${a.map((x) => `<li>${x}</li>`).join('')}</ul>`;
    const OL = (a) => `<ol class="st-steps">${a.map(([h, t]) => `<li><strong>${h}</strong><span>${t}</span></li>`).join('')}</ol>`;
    const IMP = (a) => `<div class="st-impact">${a.map(([i, h, t]) => `<div class="st-card"><span class="st-ic" aria-hidden="true">${i}</span><strong>${h}</strong><span>${t}</span></div>`).join('')}</div>`;
    const NOTE = (t) => `<p class="st-note">${t}</p>`;
    const TABS = ['❤️ قصتنا', '🧩 المشكلة', '💡 الحل', '🌍 الأثر'];

    const STORIES = {
      home: {
        hook: 'تقنية صغيرة قد تصنع فرقًا كبيرًا في يوم إنسان',
        panels: [
          P('بدأت الفكرة من أسئلة بسيطة: ماذا لو استطاع شخص أصم أن يطلب المساعدة وهو واثق أن أحدًا سيفهمه؟ وماذا لو لم تصل رسالة احتيال إلى جدّتك؟ وماذا لو تذكّر أبوك دواءه في موعده دون أن يتصل به أحد؟') +
            P('«سند» ليس تطبيقًا ضخمًا، بل أربع أدوات صغيرة تقف بجانب الناس في اللحظات التي يحتاجون فيها إلى سند.') +
            Q('أجمل التقنيات هي التي تخدم الإنسان بهدوء، دون أن تطلب منه أن يتعلّم كيف يستخدمها.'),
          P('أربع مشكلات يومية يعيشها كثيرون بصمت:') +
            UL(['<strong>حاجز التواصل</strong> بين الصم والسامعين.', '<strong>حيرة الفرز:</strong> أين أضع البطارية؟ وأين أرمي الزيت المستعمل؟', '<strong>احتيال إلكتروني</strong> يستغل الخوف والعجلة والطمع.', '<strong>نسيان الدواء</strong> عند كبار السن والمرضى.']) +
            P('والأصعب أن الحلول المتاحة غالبًا معقدة، أو تطلب حسابًا، أو لا تخاطب الناس بعربية بسيطة.'),
          P('منصة واحدة وأربع أدوات، تقوم على ثلاثة مبادئ: <strong>بساطة</strong> تناسب الجميع، و<strong>إتاحة</strong> لكل القدرات، و<strong>خصوصية</strong> تُبقي بياناتك عندك.') +
            OL([['افتح الموقع', 'بلا تسجيل ولا تثبيت.'], ['اختر الأداة', 'من القائمة أو من الصفحة الرئيسية.'], ['استفد في ثوانٍ', 'واجهات كبيرة وواضحة وخطوات قليلة.']]),
          IMP([['♿', 'شمول', 'تباين عالٍ وتكبير للخط وتنقّل بالكيبورد وتوافق مع قارئ الشاشة.'], ['🔒', 'خصوصية', 'لا حسابات ولا خوادم، وكل شيء يعمل داخل متصفحك.'], ['🤝', 'مجتمع أقوى', 'أدوات تحمي وتوعّي وتقرّب الناس من بعضهم.']]),
        ],
      },
      sign: {
        hook: 'الصمت ليس عجزًا.. الحاجز الحقيقي أننا لا نعرف كيف نُصغي بأعيننا',
        panels: [
          P('تخيّل أنك في صيدلية أو عيادة وتريد أن تقول «أحتاج مساعدة»، لكن لا أحد حولك يفهم إشارتك. هذا الموقف يعيشه كثير من الصم، ليس لأنهم بلا لغة، بل لأن من حولهم لا يعرفونها.') +
            P('«مترجم الإشارة» محاولة لبناء جسر صغير: إشارة تُرى، فتتحول إلى كلمة تُقرأ وتُسمع.') +
            Q('حين نفهم بعضنا، يصير العالم أقرب.'),
          UL(['يقدّر الاتحاد العالمي للصم أن نحو 70 مليون أصم حول العالم يستخدمون لغات الإشارة.', 'المترجمون المتخصصون قليلون وغير متاحين في كل مكان ولا في كل وقت.', 'في المواقف العاجلة (طبيب، بنك، مواصلات) قد لا يوجد من يفهم الإشارة.', 'الكتابة ليست دائمًا حلًا، فلغة الإشارة لها قواعدها الخاصة المختلفة عن لغة الكتابة.']),
          P('نستخدم كاميرا جهازك ونموذجًا للتعرف على اليد يرصد 21 نقطة فيها، ثم نحوّل شكل الأصابع إلى كلمة تُضاف للجملة وتُنطق بصوت عالٍ.') +
            OL([['شغّل الكاميرا', 'أظهر يدًا واحدة أمام الكاميرا في مكان مضاء.'], ['ثبّت الإشارة', 'لحظة قصيرة حتى يمتلئ المؤشر الأخضر.'], ['اقرأ واسمع', 'تظهر الكلمة في الجملة ويمكنك نطقها أو نسخها.']]) +
            P('<strong>ما يميّزه:</strong> يعمل من المتصفح بلا تطبيق ولا حساب، والفيديو لا يغادر جهازك.'),
          IMP([['🧏', 'للصم وضعاف السمع', 'استقلالية أكبر في المواقف اليومية.'], ['👨‍👩‍👧', 'للأسرة والأصدقاء', 'بداية سهلة لتعلّم الإشارات الأساسية.'], ['🏥', 'للمؤسسات', 'استقبال أكثر شمولًا في العيادات والبنوك والمدارس.']]) +
            NOTE('<strong>بصدق:</strong> هذه نسخة تجريبية تتعرف على 8 إشارات أساسية، وهي مصمّمة لتتوسع بإضافة إشارات جديدة أو بنموذج تعلّم آلي مدرّب على لغة الإشارة العربية.'),
        ],
      },
      waste: {
        hook: 'ما نرميه اليوم يعود إلينا غدًا.. في هوائنا وأرضنا وطعامنا',
        panels: [
          P('في كل بيت سلة مهملات، وفي هذه السلة أشياء كثيرة كان يمكن أن تبدأ حياة جديدة: ورقة تصير ورقة، وقشر الخضار يصير سمادًا، وزجاجة تصير مزهرية.') +
            P('لكن أغلبنا يرمي كل شيء معًا لأننا ببساطة لا نعرف: أين نضع هذا؟') +
            Q('طفل يتعلّم الفرز اليوم يحمي مدينته غدًا.'),
          UL(['الناس يحتارون بين حاويات كثيرة ولا يجدون إجابة سريعة بالعربية.', 'الخلط بين الأنواع قد يُفسد دفعة كاملة قابلة للتدوير.', 'مواد خطرة (بطاريات، زيوت، أدوية منتهية) تُرمى مع القمامة العادية.', 'يُهدَر ما يمكن إعادة استخدامه أو تحويله إلى سماد.']),
          P('اكتب اسم أي مخلّف فتعرف فورًا <strong>أين تضعه</strong>، و<strong>كيف تجهّزه</strong>، وما <strong>البديل الذكي عن الرمي</strong>.') +
            OL([['ابحث', 'اكتب الاسم أو اختر الفئة.'], ['جهّز', 'اشطف أو افرد أو افصل حسب الإرشاد.'], ['ضع أو أعد الاستخدام', 'الحاوية الصحيحة أو فكرة لإعادة الاستخدام.']]) +
            P('<strong>ما يميّزه:</strong> «تحدّي الفرز» يحوّل التعلّم إلى لعبة ممتعة للأطفال والكبار.'),
          IMP([['🏠', 'للأسرة', 'عادة يومية بسيطة تقلّل ما يُرمى.'], ['🏫', 'للمدارس', 'نشاط تفاعلي لتعليم الأطفال حماية البيئة.'], ['🌱', 'للبيئة', 'مخلفات أقل في المقالب وموارد أكثر تعود للاستخدام.']]) +
            NOTE('<strong>تنبيه:</strong> أسماء الحاويات وألوانها إرشادية وتختلف من منطقة لأخرى، فتأكد من نظام الجمع في حيّك.'),
        ],
      },
      scam: {
        hook: 'المحتال لا يخترق جهازك أولًا.. إنه يخترق ثقتك',
        panels: [
          P('رسالة قصيرة تصل إلى هاتف أمّك: «سيتم إيقاف حسابك خلال ساعة!». قلبها يخفق، وهي لا تعرف التقنية جيدًا، فتضغط على الرابط. هذا السيناريو يتكرر كل يوم مع كثيرين.') +
            P('الاحتيال لا يحتاج ذكاءً خارقًا، يحتاج فقط لحظة خوف أو طمع أو عجلة.') +
            Q('كلمة «انتظر» قبل الضغط قد تحمي مدخرات العمر.'),
          UL(['المحتالون ينتحلون أسماء البنوك وشركات الاتصالات والشحن بشكل مقنع.', 'يعتمدون على <strong>الاستعجال</strong> و<strong>التهديد</strong> و<strong>الجوائز الوهمية</strong>.', 'كبار السن وقليلو الخبرة الرقمية هم الأكثر عرضة.', 'معظم الأدوات تقول «خطر» دون أن تشرح السبب، فلا يتعلّم الناس الاكتشاف بأنفسهم.']),
          P('نحلّل الرابط والنص <strong>على جهازك</strong> ونعطيك درجة خطورة مع شرح كل علامة بلغة بسيطة، وماذا تفعل بعدها.') +
            OL([['الصق', 'الرسالة أو الرابط كما وصلك.'], ['افحص', 'نبحث عن علامات الاحتيال المعروفة.'], ['افهم وتصرّف', 'ترى السبب والنصيحة المناسبة.']]) +
            P('<strong>ما يميّزه:</strong> لا يكتفي بالحكم، بل <strong>يعلّمك لماذا</strong>، فتصبح أنت خط الدفاع الأول.'),
          IMP([['👵', 'لكبار السن', 'طمأنينة وأداة سهلة قبل أي ضغطة.'], ['👨‍👩‍👧‍👦', 'للأسرة', 'يعلّم الأبناء كيف يحمون آباءهم وأجدادهم.'], ['🛡️', 'للمجتمع', 'وعي أكبر يقلّل نجاح الاحتيال.']]) +
            NOTE('<strong>بصدق:</strong> الفحص يعتمد على قواعد إرشادية ولا يفتح الرابط، وهو لا يغني عن حذرك الشخصي.'),
        ],
      },
      meds: {
        hook: 'جرعة منسيّة قد تكون الفرق بين يوم عادي ويوم صعب',
        panels: [
          P('كم مرة سألتَ أحد والديك: «هل أخذت دواءك؟». السؤال يحمل حبًّا وقلقًا في آن واحد، لكنك لا تستطيع أن تكون بجانبهم في كل موعد.') +
            P('هذه الأداة تحاول أن تكون ذلك الصوت اللطيف الذي يقول في الوقت المناسب: «حان موعد دوائك».') +
            Q('الاهتمام الصغير في وقته يصنع فرقًا كبيرًا.'),
          UL(['تشير تقارير لمنظمة الصحة العالمية إلى أن نحو نصف المرضى الذين يتناولون علاجًا طويل الأمد لا يلتزمون به كما وُصف.', 'تعدّد الأدوية والمواعيد يربك كبار السن.', 'كثير من التطبيقات معقدة، بخط صغير، وتتطلب حسابًا.', 'نسيان الجرعات قد يضعف أثر العلاج.']),
          P('واجهة <strong>كبيرة وواضحة</strong> تذكّرك بالصوت والنطق والإشعار، وتسجّل التزامك بضغطة واحدة.') +
            OL([['أضف دواءك', 'الاسم والجرعة ومواعيد اليوم.'], ['استقبل التذكير', 'صوت ونطق وإشعار في الموعد.'], ['اضغط «تناولته»', 'وتابع التزامك خلال الأسبوع.']]) +
            P('<strong>ما يميّزه:</strong> بلا حساب ولا خوادم، وبياناتك تبقى على جهازك.'),
          IMP([['🧓', 'لكبار السن', 'استقلالية وثقة في إدارة أدويتهم.'], ['💞', 'للأسرة', 'طمأنينة بأن الدواء لن يُنسى.'], ['📈', 'للالتزام العلاجي', 'متابعة واضحة تشجّع على الاستمرار.']]) +
            NOTE('<strong>تنبيه طبي:</strong> الأداة للتذكير فقط، ولا تغني عن استشارة الطبيب أو الصيدلي.'),
        ],
      },
    };

    $$('[data-story]').forEach((box) => {
      const key = box.dataset.story, s = STORIES[key];
      if (!s) return;
      box.innerHTML = `
        <div class="story-head"><p class="story-kicker">فكرة المشروع</p><h2 class="story-title" id="st-${key}">${s.hook}</h2></div>
        <div class="story-tabs" role="tablist" aria-label="شرح الفكرة">
          ${TABS.map((t, i) => `<button type="button" class="story-tab" role="tab" id="stab-${key}-${i}" aria-controls="span-${key}-${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${t}</button>`).join('')}
        </div>
        ${s.panels.map((html, i) => `<div class="story-panel" role="tabpanel" id="span-${key}-${i}" aria-labelledby="stab-${key}-${i}" tabindex="0"${i === 0 ? '' : ' hidden'}>${html}</div>`).join('')}`;
      box.setAttribute('role', 'region');
      box.setAttribute('aria-labelledby', 'st-' + key);
      const tabs = $$('[role="tab"]', box), panels = $$('[role="tabpanel"]', box);
      const select = (i, focus) => {
        tabs.forEach((t, j) => { t.setAttribute('aria-selected', String(i === j)); t.tabIndex = i === j ? 0 : -1; panels[j].hidden = i !== j; });
        if (focus) tabs[i].focus();
      };
      tabs.forEach((t, i) => {
        t.addEventListener('click', () => select(i));
        t.addEventListener('keydown', (e) => {
          const n = tabs.length;
          let k = null;
          if (e.key === 'ArrowLeft') k = (i + 1) % n;          /* RTL: اليسار = التالي */
          else if (e.key === 'ArrowRight') k = (i - 1 + n) % n;
          else if (e.key === 'Home') k = 0;
          else if (e.key === 'End') k = n - 1;
          if (k !== null) { e.preventDefault(); select(k, true); }
        });
      });
    });

    /* ===================== التشغيل ===================== */
    applyPrefs();
    route();
  })();
}
