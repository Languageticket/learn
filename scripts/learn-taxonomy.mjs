/**
 * Single Source of Truth: LanguageTicket Learn 13-Language Persona Taxonomy,
 * Navigation Labels, UI Copy, Accent Packs & Interactive 3-Question Quiz Config.
 */

export const LEARN_ORIGIN = 'https://learn.languageticket.com';
export const APP_ORIGIN = 'https://languageticket.app';
export const MKT_ORIGIN = 'https://www.languageticket.com';
export const TCH_ORIGIN = 'https://www.teacher.languageticket.com';

export const ALL_LANGS = [
  { code: 'en', hreflang: 'en', dir: 'ltr', prefix: '', name: 'English', short: 'EN' },
  { code: 'ar', hreflang: 'ar', dir: 'rtl', prefix: '/ar', name: 'العربية', short: 'AR' },
  { code: 'fr', hreflang: 'fr', dir: 'ltr', prefix: '/fr', name: 'Français', short: 'FR' },
  { code: 'de', hreflang: 'de', dir: 'ltr', prefix: '/de', name: 'Deutsch', short: 'DE' },
  { code: 'es', hreflang: 'es', dir: 'ltr', prefix: '/es', name: 'Español', short: 'ES' },
  { code: 'it', hreflang: 'it', dir: 'ltr', prefix: '/it', name: 'Italiano', short: 'IT' },
  { code: 'pt', hreflang: 'pt', dir: 'ltr', prefix: '/pt', name: 'Português', short: 'PT' },
  { code: 'tr', hreflang: 'tr', dir: 'ltr', prefix: '/tr', name: 'Türkçe', short: 'TR' },
  { code: 'ru', hreflang: 'ru', dir: 'ltr', prefix: '/ru', name: 'Русский', short: 'RU' },
  { code: 'zh-CN', hreflang: 'zh-Hans', dir: 'ltr', prefix: '/zh-CN', name: '简体中文', short: 'ZH' },
  { code: 'ja', hreflang: 'ja', dir: 'ltr', prefix: '/ja', name: '日本語', short: 'JA' },
  { code: 'ko', hreflang: 'ko', dir: 'ltr', prefix: '/ko', name: '한국어', short: 'KO' },
  { code: 'hi', hreflang: 'hi', dir: 'ltr', prefix: '/hi', name: 'हिन्दी', short: 'HI' },
];

export const NON_EN_LANGS = ALL_LANGS.filter((l) => l.code !== 'en');
export const LANG_BY_CODE = new Map(ALL_LANGS.map((l) => [l.code, l]));

export const PERSONA_KEYS = ['students', 'parents', 'teachers', 'organizations', 'affiliates', 'compare'];

export const PERSONA_SVG_ICONS = {
  students: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>',
  parents: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  teachers: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
  organizations: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M3 9h6M3 15h6M14 9h3M14 15h3"/></svg>',
  affiliates: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>',
  compare: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
};

export const PERSONA_DEFS = {
  students: {
    key: 'students',
    roleValue: 'student',
    image: '/images/spoken-english.webp',
    ctaHref: (lp) => `${APP_ORIGIN}${lp}/register/student`,
    secondaryHref: (lp) => `${APP_ORIGIN}${lp}/placement`,
    tracks: ['speaking-pronunciation', 'business-career', 'ielts-exams', 'cefr-foundations', 'study-habits'],
  },
  parents: {
    key: 'parents',
    roleValue: 'parent',
    image: '/images/kids-picture-cards.webp',
    ctaHref: (lp) => `${APP_ORIGIN}${lp}/register/parent`,
    secondaryHref: () => `https://parent.languageticket.com/`,
    tracks: ['early-phonics', 'teens-tweens', 'safety-coppa', 'bilingual-home', 'family-wallet'],
  },
  teachers: {
    key: 'teachers',
    roleValue: 'teacher',
    image: '/images/teachers-workshop.webp',
    ctaHref: (lp) => `${TCH_ORIGIN}${lp}/`,
    secondaryHref: () => `${MKT_ORIGIN}/free-visuals/`,
    tracks: ['online-craft', 'lesson-design', 'methodologies-assessment', 'careers-onboarding', 'edtech-growth'],
  },
  organizations: {
    key: 'organizations',
    roleValue: 'organization',
    image: '/images/corporate-workplace.webp',
    ctaHref: (lp) => `${APP_ORIGIN}${lp}/register/organization`,
    secondaryHref: () => `${MKT_ORIGIN}/organizations/`,
    tracks: ['corporate-roi', 'cohorts-seats', 'cefr-auditing', 'workplace-comms'],
  },
  affiliates: {
    key: 'affiliates',
    roleValue: 'affiliate',
    image: '/images/edtech-laptop.webp',
    ctaHref: (lp) => `${APP_ORIGIN}${lp}/register/affiliate`,
    secondaryHref: () => `${MKT_ORIGIN}/why-languageticket/`,
    tracks: ['audience-playbooks', 'content-funnels', 'program-vouchers'],
  },
  compare: {
    key: 'compare',
    roleValue: 'student',
    image: '/images/cefr-review.webp',
    ctaHref: (lp) => `${APP_ORIGIN}${lp}/placement`,
    secondaryHref: () => `${MKT_ORIGIN}/why-languageticket/`,
    tracks: ['peer-comparisons', 'switcher-guides', 'egypt-mena', 'buyer-guides'],
  },
};

export const UI_I18N = {
  en: {
    siteName: 'LanguageTicket Learn',
    badge: 'Learn Hub',
    navStudents: 'Students',
    navParents: 'Parents',
    navTeachers: 'Teachers',
    navOrganizations: 'Organizations',
    navAffiliates: 'Affiliates',
    navCompare: 'Compare',
    navCta: 'Free CEFR Check',
    allArticles: 'All Guides',
    searchPh: 'Search guides by topic, level, or role…',
    searchBtn: 'Search',
    darkLabel: 'Toggle dark mode',
    heroEyebrow: 'Personalized English Learning Library · 13 Languages',
    heroTitle: 'Guides built for <em>who you are</em>.',
    heroSub: 'Pick your role below and answer 3 quick questions to unlock your tailored reading path—whether you are learning, parenting, teaching, training a team, or partnering with us.',
    heroPrimary: 'Find My Path →',
    heroSecondary: 'Browse All Guides',
    quizTitle: 'Build Your Personal Guide Path',
    quizSub: 'Pick your role and answer 3 fast questions. We will match your starting articles immediately.',
    quizStep1: 'Step 1 of 2 · Who are you?',
    quizStep2: 'Step 2 of 2 · Quick personalization',
    quizResultTitle: 'Your Personalized Starting Path',
    quizReset: 'Change Role / Retake',
    quizOpenHub: 'Open full hub →',
    quizGetOffer: 'Claim 10% Reader Code',
    quizGetKit: 'Get Free Role Kit',
    personas: {
      students: { label: 'Students & Adults', short: 'Students', desc: 'Speaking, Business English, IELTS & CEFR fluency from A0 to C2.' },
      parents: { label: 'Parents & Kids', short: 'Parents', desc: 'Early phonics, safe live classes (ages 6–15), and shared Family Wallets.' },
      teachers: { label: 'Teachers & Educators', short: 'Teachers', desc: 'Ready lesson decks, live pacing craft, pedagogy & zero unpaid prep.' },
      organizations: { label: 'Organizations & HR', short: 'Organizations', desc: 'Team seat pools, CSV onboarding, CEFR audits & workplace fluency.' },
      affiliates: { label: 'Affiliates & Partners', short: 'Affiliates', desc: 'Tracked referrals, content playbooks, and 15%-discounted credit vouchers.' },
      compare: { label: 'Compare & Guides', short: 'Compare', desc: '12 honest platform comparisons, switcher guides & Egypt/GCC playbooks.' },
    },
    tracks: {
      'speaking-pronunciation': 'Speaking & Pronunciation',
      'business-career': 'Business & Career',
      'ielts-exams': 'IELTS & Exams',
      'cefr-foundations': 'CEFR Foundations',
      'study-habits': 'Study Habits',
      'early-phonics': 'Early Phonics (6–10)',
      'teens-tweens': 'Tweens & Teens (11–15)',
      'safety-coppa': 'Safety & COPPA',
      'bilingual-home': 'Bilingual Home',
      'family-wallet': 'Family Wallet & Costs',
      'online-craft': 'Online Teaching Craft',
      'lesson-design': 'Lesson Design & Decks',
      'methodologies-assessment': 'Methodologies & Assessment',
      'careers-onboarding': 'Careers & Onboarding',
      'edtech-growth': 'EdTech & Teacher Growth',
      'corporate-roi': 'Corporate Training ROI',
      'cohorts-seats': 'Cohorts & Seat Pools',
      'cefr-auditing': 'CEFR Benchmarking',
      'workplace-comms': 'Workplace Communication',
      'audience-playbooks': 'Audience Playbooks',
      'content-funnels': 'Content & Referral Funnels',
      'program-vouchers': 'Program & Vouchers',
      'peer-comparisons': 'Platform Comparisons',
      'switcher-guides': 'Switching Guides',
      'egypt-mena': 'Egypt & GCC Guides',
      'buyer-guides': 'Buyer Guides',
    },
    tocHeading: 'On This Page',
    readMin: 'min read',
    bestFor: 'Who this guide helps',
    faqHeading: 'Frequently Asked Questions',
    relatedHeading: 'Continue in this track',
    ctaTitle: 'Practice Live for 60 Full Minutes',
    ctaBody: 'Free 30-min 1-on-1 CEFR check included. Private (350 EGP / $7), Duo (300 EGP / $6), Trio (250 EGP / $5), or Quad (200 EGP / $4).',
    ctaPrimary: 'Start Free Account →',
    ctaSecondary: '312 Free Study Visuals',
    popupPill: 'Get 10% off — Google Sign-In',
    popupTitle: 'Unlock {pct}% Off Your First Credit Pack',
    popupSub: 'Verify with Google (email only—no Calendar access) and we will email your private single-use code straight to your inbox.',
    popupKitTitle: 'Get Your Free {role} Welcome Kit',
    popupKitSub: 'Verify with Google (email only) and receive our curated {role} starter checklist and resource links.',
    popupGoogleBtn: 'Continue with Google',
    popupOptIn: 'Also send me occasional learning guides (optional)',
    popupNoSpam: 'Transactional delivery only unless you opt in above. Unsubscribe anytime.',
    popupDismiss: 'No thanks, continue reading',
    popupDoneTitle: 'Check Your Inbox!',
    popupDoneBody: 'We sent your reward to {email}. You can also open your Wallet inside the LanguageTicket app.',
    popupExistingTitle: 'Already Claimed',
    popupExistingBody: 'A reward was already issued for {email}. Open your LanguageTicket Wallet to view unused credits or offers.',
    footerBrand: '© 2026 LanguageTicket Learn · Live & Online',
    footerHours: 'Support (Cairo Time): 8 AM–12 PM & 3 PM–9 PM daily',
    crumbRoot: 'Learn Hub',
    allHubsHeading: 'Explore by User Role',
    featuredHeading: 'Featured Flagship Guides',
    mainSite: 'Main Site',
    appLabel: 'App',
    teachLabel: 'Teach',
    supportLabel: 'Support',
    saveLabel: 'Save',
    savedLabel: 'Saved',
    copyLabel: 'Copy link',
    copiedLabel: 'Copied!',
    noResults: 'No matching guides found. Try another keyword or clear your filters.',
    allTracks: 'All Tracks',
  },
  ar: {
    siteName: 'مركز تعلّم LanguageTicket',
    badge: 'مركز التعلم',
    navStudents: 'الطلاب',
    navParents: 'أولياء الأمور',
    navTeachers: 'المعلمون',
    navOrganizations: 'المؤسسات',
    navAffiliates: 'الشركاء',
    navCompare: 'المقارنات',
    navCta: 'تقييم مجاني 30 د',
    allArticles: 'كل الأدلة',
    searchPh: 'ابحث حسب الموضوع أو المستوى أو الدور…',
    searchBtn: 'بحث',
    darkLabel: 'تبديل الوضع الليلي',
    heroEyebrow: 'مكتبة تعلم الإنجليزية المخصصة · 13 لغة',
    heroTitle: 'أدلة مصممة <em>لدورك أنت</em>.',
    heroSub: 'اختر دورك وأجب عن 3 أسئلة سريعة لنرتّب لك خطة القراءة الأنسب—سواء كنت طالباً، ولي أمر، معلماً، مسؤول تدريب، أو شريكاً.',
    heroPrimary: 'ابدأ مساري ←',
    heroSecondary: 'تصفح كل الأدلة',
    quizTitle: 'اصنع مسار القراءة الخاص بك',
    quizSub: 'اختر دورك وأجب عن 3 أسئلة سريعة لنقترح عليك أفضل 6 أدلة للبدء.',
    quizStep1: 'الخطوة 1 من 2 · من أنت؟',
    quizStep2: 'الخطوة 2 من 2 · تخصيص سريع',
    quizResultTitle: 'مسار البداية المخصص لك',
    quizReset: 'تغيير الدور / إعادة',
    quizOpenHub: 'افتح القسم بالكامل ←',
    quizGetOffer: 'احصل على خصم 10%',
    quizGetKit: 'احصل على حقيبة الدور',
    personas: {
      students: { label: 'الطلاب والبالغون', short: 'الطلاب', desc: 'المحادثة، بيزنس إنجلش، IELTS وطلاقة CEFR من A0 إلى C2.' },
      parents: { label: 'أولياء الأمور والأطفال', short: 'أولياء الأمور', desc: 'الصوتيات المبكرة، حصص آمنة للأطفال (6–15)، والمحفظة العائلية.' },
      teachers: { label: 'المعلمون والمدربون', short: 'المعلمون', desc: 'شرائح دروس جاهزة، إدارة الحصة 60 د، وتدريس بدون تحضير مجاني.' },
      organizations: { label: 'المؤسسات وHR', short: 'المؤسسات', desc: 'باقات فرق العمل، استيراد CSV، تقييم CEFR، وتطوير التواصل.' },
      affiliates: { label: 'الشركاء والمسوّقون', short: 'الشركاء', desc: 'إحالات موثقة، أدلة محتوى، وقسائم رصيد بخصم 15%.' },
      compare: { label: 'المقارنات والأدلة', short: 'المقارنات', desc: 'مقارنات شفافة بين 12 منصة وأدلة مصر والخليج.' },
    },
    tracks: {
      'speaking-pronunciation': 'المحادثة والنطق',
      'business-career': 'الأعمال والمهنة',
      'ielts-exams': 'IELTS والاختبارات',
      'cefr-foundations': 'أساسيات CEFR',
      'study-habits': 'عادات المذاكرة',
      'early-phonics': 'الصوتيات المبكرة (6–10)',
      'teens-tweens': 'اليافعون (11–15)',
      'safety-coppa': 'الأمان وCOPPA',
      'bilingual-home': 'المنزل ثنائي اللغة',
      'family-wallet': 'المحفظة العائلية',
      'online-craft': 'مهارات التدريس أونلاين',
      'lesson-design': 'تصميم الدروس',
      'methodologies-assessment': 'المنهجيات والتقييم',
      'careers-onboarding': 'المسار المهني والانضمام',
      'edtech-growth': 'التقنية وتطوير المعلم',
      'corporate-roi': 'عائد التدريب المؤسسي',
      'cohorts-seats': 'إدارة المقاعد والمجموعات',
      'cefr-auditing': 'قياس مستوى الفرق',
      'workplace-comms': 'التواصل في العمل',
      'audience-playbooks': 'أدلة الجمهور',
      'content-funnels': 'استراتيجيات المحتوى',
      'program-vouchers': 'القواعد والقسائم',
      'peer-comparisons': 'مقارنة المنصات',
      'switcher-guides': 'أدلة الانتقال',
      'egypt-mena': 'أدلة مصر والخليج',
      'buyer-guides': 'أدلة الاختيار',
    },
    tocHeading: 'محتويات الصفحة',
    readMin: 'دقائق قراءة',
    bestFor: 'لمن صُمم هذا الدليل؟',
    faqHeading: 'الأسئلة الشائعة',
    relatedHeading: 'تابع في هذا المسار',
    ctaTitle: 'تدرّب مباشرة لمدة 60 دقيقة كاملة',
    ctaBody: 'تقييم CEFR مجاني 30 دقيقة. فردي (350 ج.م / $7)، ثنائي (300 ج.م / $6)، ثلاثي (250 ج.م / $5)، أو رباعي (200 ج.م / $4).',
    ctaPrimary: 'أنشئ حساباً مجانياً ←',
    ctaSecondary: '312 بطاقة بصرية مجانية',
    popupPill: 'خصم 10% عبر Google',
    popupTitle: 'احصل على خصم {pct}% لأول باقة رصيد',
    popupSub: 'أكّد بريدك عبر Google (بدون صلاحية التقويم) لنرسل كود الخصم الشخصي مباشرة لبريدك.',
    popupKitTitle: 'احصل على حقيبة {role} المجانية',
    popupKitSub: 'أكّد حسابك عبر Google لتصلك قائمة البدء السريع والروابط الرسمية.',
    popupGoogleBtn: 'المتابعة عبر Google',
    popupOptIn: 'أرسل لي أدلة تعلم مختارة أحياناً (اختياري)',
    popupNoSpam: 'رسالة تنفيذية فقط ما لم توافق أعلاه.',
    popupDismiss: 'لا شكراً، سأكمل القراءة',
    popupDoneTitle: 'تفقّد بريدك الآن!',
    popupDoneBody: 'أرسلنا هديتك إلى {email}. يمكنك أيضاً رؤية الكود داخل محفظتك في التطبيق.',
    popupExistingTitle: 'تم الاستلام مسبقاً',
    popupExistingBody: 'سبق إصدار مكافأة لهذا البريد {email}. افتح المحفظة في التطبيق للاطلاع على العروض.',
    footerBrand: '© 2026 مركز تعلّم LanguageTicket · Live & Online',
    footerHours: 'ساعات الدعم (توقيت القاهرة): 8 ص–12 م و3 م–9 م يومياً',
    crumbRoot: 'مركز التعلم',
    allHubsHeading: 'استكشف حسب نوع المستخدم',
    featuredHeading: 'الأدلة الرئيسية المميزة',
    mainSite: 'الموقع الرئيسي',
    appLabel: 'التطبيق',
    teachLabel: 'التدريس',
    supportLabel: 'الدعم',
    saveLabel: 'حفظ',
    savedLabel: 'محفوظ',
    copyLabel: 'نسخ الرابط',
    copiedLabel: 'تم النسخ!',
    noResults: 'لا توجد نتائج مطابقة. جرّب كلمة أخرى.',
    allTracks: 'كل المسارات',
  },
  fr: {
    siteName: 'LanguageTicket Learn', badge: 'Hub Learn', navStudents: 'Élèves', navParents: 'Parents', navTeachers: 'Enseignants', navOrganizations: 'Organisations', navAffiliates: 'Affiliés', navCompare: 'Comparer', navCta: 'Test CEFR gratuit', allArticles: 'Tous les guides', searchPh: 'Rechercher un guide…', searchBtn: 'Chercher', darkLabel: 'Mode sombre',
    heroEyebrow: 'Bibliothèque d’anglais personnalisée · 13 langues', heroTitle: 'Des guides conçus pour <em>votre profil</em>.', heroSub: 'Choisissez votre rôle et répondez à 3 questions pour obtenir votre parcours de lecture sur mesure.', heroPrimary: 'Trouver mon parcours →', heroSecondary: 'Tous les guides',
    quizTitle: 'Créez votre parcours personnalisé', quizSub: 'Choisissez votre profil et répondez à 3 questions rapides.', quizStep1: 'Étape 1/2 · Qui êtes-vous ?', quizStep2: 'Étape 2/2 · Personnalisation rapide', quizResultTitle: 'Votre parcours de départ', quizReset: 'Changer de rôle', quizOpenHub: 'Voir la rubrique →', quizGetOffer: 'Obtenir -10% via Google', quizGetKit: 'Recevoir mon kit gratuit',
    personas: { students: { label: 'Élèves & Adultes', short: 'Élèves', desc: 'Oral, anglais pro, IELTS et progression CEFR A0–C2.' }, parents: { label: 'Parents & Enfants', short: 'Parents', desc: 'Phonics dès 6 ans, sécurité COPPA et crédits partagés.' }, teachers: { label: 'Enseignants', short: 'Enseignants', desc: 'Slides prêts à l’emploi, rythme 60 min et zéro prép impayée.' }, organizations: { label: 'Organisations & RH', short: 'Organisations', desc: 'Pools de crédits, CSV équipes et audits CEFR.' }, affiliates: { label: 'Affiliés & Partenaires', short: 'Affiliés', desc: 'Commissions suivies, guides et bons remisés à 15%.' }, compare: { label: 'Comparatifs', short: 'Comparer', desc: '12 comparatifs objectifs et guides de transition.' } },
    tracks: {}, tocHeading: 'Sommaire', readMin: 'min de lecture', bestFor: 'Pour qui ?', faqHeading: 'Questions fréquentes', relatedHeading: 'À lire ensuite', ctaTitle: '60 minutes en direct avec un professeur', ctaBody: 'Évaluation CEFR 30 min offerte. Privé ($7), Duo ($6), Trio ($5), Quad ($4).', ctaPrimary: 'Créer un compte gratuit →', ctaSecondary: '312 visuels gratuits',
    popupPill: '-10% · Connexion Google', popupTitle: 'Débloquez {pct}% sur votre 1er pack', popupSub: 'Vérifiez votre compte Google (e-mail uniquement, sans accès Agenda).', popupKitTitle: 'Recevez votre kit {role}', popupKitSub: 'Vérifiez via Google pour recevoir nos ressources de démarrage.', popupGoogleBtn: 'Continuer avec Google', popupOptIn: 'Recevoir aussi des guides de révision (optionnel)', popupNoSpam: 'Aucune inscription marketing forcée.', popupDismiss: 'Non merci, continuer', popupDoneTitle: 'Vérifiez votre boîte mail !', popupDoneBody: 'Envoyé à {email}. Retrouvez aussi le code dans votre Wallet.', popupExistingTitle: 'Déjà réclamé', popupExistingBody: 'Un code a déjà été envoyé à {email}.', footerBrand: '© 2026 LanguageTicket Learn · Live & Online', footerHours: 'Support (Le Caire) : 8h–12h et 15h–21h', crumbRoot: 'Learn Hub', allHubsHeading: 'Explorer par profil', featuredHeading: 'Guides phares', mainSite: 'Site principal', appLabel: 'Appli', teachLabel: 'Enseigner', supportLabel: 'Support', saveLabel: 'Sauver', savedLabel: 'Sauvé', copyLabel: 'Copier', copiedLabel: 'Copié !', noResults: 'Aucun guide trouvé.', allTracks: 'Tous les thèmes',
  },
  de: {
    siteName: 'LanguageTicket Learn', badge: 'Learn Hub', navStudents: 'Lernende', navParents: 'Eltern', navTeachers: 'Lehrkräfte', navOrganizations: 'Unternehmen', navAffiliates: 'Partner', navCompare: 'Vergleich', navCta: 'Gratis CEFR-Check', allArticles: 'Alle Guides', searchPh: 'Guides durchsuchen…', searchBtn: 'Suchen', darkLabel: 'Dark Mode',
    heroEyebrow: 'Personalisierte Englisch-Bibliothek · 13 Sprachen', heroTitle: 'Guides genau für <em>Ihre Rolle</em>.', heroSub: 'Wählen Sie Ihre Rolle und beantworten Sie 3 kurze Fragen für Ihren persönlichen Lesepfad.', heroPrimary: 'Pfad starten →', heroSecondary: 'Alle Guides',
    quizTitle: 'Persönlichen Lesepfad erstellen', quizSub: 'Rolle wählen, 3 Fragen beantworten, sofort starten.', quizStep1: 'Schritt 1/2 · Wer sind Sie?', quizStep2: 'Schritt 2/2 · Kurze Auswahl', quizResultTitle: 'Ihr Startpfad', quizReset: 'Rolle ändern', quizOpenHub: 'Bereich öffnen →', quizGetOffer: '10% Code sichern', quizGetKit: 'Starter-Kit erhalten',
    personas: { students: { label: 'Lernende & Erwachsene', short: 'Lernende', desc: 'Sprechen, Business-Englisch, IELTS & CEFR A0–C2.' }, parents: { label: 'Eltern & Kinder', short: 'Eltern', desc: 'Phonics (6–15), Kindersicherheit & Familien-Guthaben.' }, teachers: { label: 'Lehrkräfte', short: 'Lehrkräfte', desc: 'Fertige Folien, Live-Unterricht ohne unbezahlte Vorbereitungszeit.' }, organizations: { label: 'Organisationen & HR', short: 'Unternehmen', desc: 'Team-Pools, CSV-Import & CEFR-Audits.' }, affiliates: { label: 'Partner & Affiliates', short: 'Partner', desc: 'Provisionen, Playbooks & 15%-Gutscheine.' }, compare: { label: 'Vergleiche', short: 'Vergleich', desc: '12 faire Plattform-Vergleiche & Wechsel-Guides.' } },
    tracks: {}, tocHeading: 'Auf dieser Seite', readMin: 'Min. Lesezeit', bestFor: 'Für wen?', faqHeading: 'Häufige Fragen', relatedHeading: 'Passend dazu', ctaTitle: '60 Minuten live üben', ctaBody: 'Gratis 30-Min.-Einstufung. Einzel ($7), Duo ($6), Trio ($5), Quad ($4).', ctaPrimary: 'Kostenlos starten →', ctaSecondary: '312 Gratis-Visuals',
    popupPill: '10% Rabatt · Google', popupTitle: '{pct}% auf Ihr erstes Paket', popupSub: 'Per Google bestätigen (nur E-Mail, kein Kalender-Zugriff).', popupKitTitle: 'Kostenloses {role}-Kit', popupKitSub: 'Per Google bestätigen und Start-Checkliste erhalten.', popupGoogleBtn: 'Mit Google fortfahren', popupOptIn: 'Gelegentliche Lern-Tipps senden (optional)', popupNoSpam: 'Keine automatischen Werbe-E-Mails.', popupDismiss: 'Weiterlesen', popupDoneTitle: 'Posteingang prüfen!', popupDoneBody: 'An {email} gesendet. Auch im Wallet sichtbar.', popupExistingTitle: 'Bereits erhalten', popupExistingBody: 'Bereits an {email} ausgestellt.', footerBrand: '© 2026 LanguageTicket Learn · Live & Online', footerHours: 'Support (Kairo): 8–12 & 15–21 Uhr', crumbRoot: 'Learn Hub', allHubsHeading: 'Nach Rolle entdecken', featuredHeading: 'Top-Guides', mainSite: 'Hauptseite', appLabel: 'App', teachLabel: 'Unterrichten', supportLabel: 'Support', saveLabel: 'Merken', savedLabel: 'Gemerkt', copyLabel: 'Kopieren', copiedLabel: 'Kopiert!', noResults: 'Keine Treffer.', allTracks: 'Alle Themen',
  },
  es: {
    siteName: 'LanguageTicket Learn', badge: 'Learn Hub', navStudents: 'Estudiantes', navParents: 'Padres', navTeachers: 'Docentes', navOrganizations: 'Empresas', navAffiliates: 'Afiliados', navCompare: 'Comparar', navCta: 'Test CEFR gratis', allArticles: 'Todas las guías', searchPh: 'Buscar guías…', searchBtn: 'Buscar', darkLabel: 'Modo oscuro',
    heroEyebrow: 'Biblioteca personalizada · 13 idiomas', heroTitle: 'Guías pensadas para <em>tu perfil</em>.', heroSub: 'Elige tu rol y responde 3 preguntas rápidas para ver tu ruta de lectura ideal.', heroPrimary: 'Crear mi ruta →', heroSecondary: 'Ver todas las guías',
    quizTitle: 'Tu ruta personalizada', quizSub: 'Elige tu rol y responde 3 preguntas.', quizStep1: 'Paso 1/2 · ¿Quién eres?', quizStep2: 'Paso 2/2 · Personalización', quizResultTitle: 'Tu punto de partida', quizReset: 'Cambiar rol', quizOpenHub: 'Abrir sección →', quizGetOffer: 'Código 10% con Google', quizGetKit: 'Recibir kit gratis',
    personas: { students: { label: 'Estudiantes y Adultos', short: 'Estudiantes', desc: 'Conversación, inglés laboral, IELTS y CEFR A0–C2.' }, parents: { label: 'Padres e Hijos', short: 'Padres', desc: 'Phonics (6–15), seguridad y billetera familiar compartida.' }, teachers: { label: 'Docentes', short: 'Docentes', desc: 'Slides listos y enseñanza sin preparación no pagada.' }, organizations: { label: 'Empresas y RRHH', short: 'Empresas', desc: 'Pools de equipo, CSV y auditorías CEFR.' }, affiliates: { label: 'Afiliados y Socios', short: 'Afiliados', desc: 'Comisiones, playbooks y vales con 15% de descuento.' }, compare: { label: 'Comparativas', short: 'Comparar', desc: '12 comparativas honestas y guías de cambio.' } },
    tracks: {}, tocHeading: 'En esta página', readMin: 'min de lectura', bestFor: 'Ideal para', faqHeading: 'Preguntas frecuentes', relatedHeading: 'Sigue leyendo', ctaTitle: '60 minutos en vivo cada clase', ctaBody: 'Evaluación CEFR gratis de 30 min. Privado ($7), Dúo ($6), Trío ($5), Quad ($4).', ctaPrimary: 'Crear cuenta gratis →', ctaSecondary: '312 visuales gratis',
    popupPill: '10% dto. · Google', popupTitle: '{pct}% en tu primer paquete', popupSub: 'Verifica con Google (solo email, sin acceso al calendario).', popupKitTitle: 'Kit gratuito para {role}', popupKitSub: 'Verifica con Google para recibir tu guía de inicio.', popupGoogleBtn: 'Continuar con Google', popupOptIn: 'Enviarme guías ocasionales (opcional)', popupNoSpam: 'Sin suscripción automática a marketing.', popupDismiss: 'Seguir leyendo', popupDoneTitle: '¡Revisa tu correo!', popupDoneBody: 'Enviado a {email}. También disponible en tu billetera.', popupExistingTitle: 'Ya reclamado', popupExistingBody: 'Ya se envió una recompensa a {email}.', footerBrand: '© 2026 LanguageTicket Learn · Live & Online', footerHours: 'Soporte (El Cairo): 8–12 h y 15–21 h', crumbRoot: 'Learn Hub', allHubsHeading: 'Explorar por usuario', featuredHeading: 'Guías destacadas', mainSite: 'Sitio principal', appLabel: 'App', teachLabel: 'Enseñar', supportLabel: 'Soporte', saveLabel: 'Guardar', savedLabel: 'Guardado', copyLabel: 'Copiar', copiedLabel: '¡Copiado!', noResults: 'Sin resultados.', allTracks: 'Todos los temas',
  },
  it: {
    siteName: 'LanguageTicket Learn', badge: 'Learn Hub', navStudents: 'Studenti', navParents: 'Genitori', navTeachers: 'Docenti', navOrganizations: 'Aziende', navAffiliates: 'Partner', navCompare: 'Confronti', navCta: 'Test CEFR gratis', allArticles: 'Tutte le guide', searchPh: 'Cerca guide…', searchBtn: 'Cerca', darkLabel: 'Tema scuro',
    heroEyebrow: 'Libreria personalizzata · 13 lingue', heroTitle: 'Guide pensate per <em>chi sei</em>.', heroSub: 'Scegli il tuo ruolo e rispondi a 3 domande per sbloccare il tuo percorso.', heroPrimary: 'Trova il mio percorso →', heroSecondary: 'Tutte le guide',
    quizTitle: 'Il tuo percorso di lettura', quizSub: 'Scegli il ruolo e rispondi a 3 domande.', quizStep1: '1/2 · Chi sei?', quizStep2: '2/2 · Personalizzazione', quizResultTitle: 'Da dove iniziare', quizReset: 'Cambia ruolo', quizOpenHub: 'Apri sezione →', quizGetOffer: 'Ottieni -10%', quizGetKit: 'Ricevi kit gratis',
    personas: { students: { label: 'Studenti e Adulti', short: 'Studenti', desc: 'Conversazione, business, IELTS e CEFR A0–C2.' }, parents: { label: 'Genitori e Bambini', short: 'Genitori', desc: 'Fonetica (6–15), sicurezza e wallet familiare.' }, teachers: { label: 'Docenti', short: 'Docenti', desc: 'Slide pronte e zero preparazione non retribuita.' }, organizations: { label: 'Aziende e HR', short: 'Aziende', desc: 'Crediti di team, CSV e audit CEFR.' }, affiliates: { label: 'Affiliati e Partner', short: 'Partner', desc: 'Commissioni, guide e voucher -15%.' }, compare: { label: 'Confronti', short: 'Confronti', desc: '12 confronti trasparenti e guide al passaggio.' } },
    tracks: {}, tocHeading: 'Indice', readMin: 'min di lettura', bestFor: 'Pensato per', faqHeading: 'Domande frequenti', relatedHeading: 'Continua nel percorso', ctaTitle: '60 minuti dal vivo con un docente', ctaBody: 'Valutazione gratuita 30 min. Privata ($7), Duo ($6), Trio ($5), Quad ($4).', ctaPrimary: 'Crea account gratis →', ctaSecondary: '312 immagini gratis',
    popupPill: '-10% · Google', popupTitle: 'Sblocca il {pct}% sul 1° pacchetto', popupSub: 'Verifica con Google (solo email, nessun accesso calendario).', popupKitTitle: 'Kit gratuito {role}', popupKitSub: 'Verifica con Google per ricevere la checklist.', popupGoogleBtn: 'Continua con Google', popupOptIn: 'Inviami consigli di studio occasionali (opzionale)', popupNoSpam: 'Nessun marketing automatico.', popupDismiss: 'Continua a leggere', popupDoneTitle: 'Controlla la tua email!', popupDoneBody: 'Inviato a {email}. Visibile anche nel Wallet.', popupExistingTitle: 'Già richiesto', popupExistingBody: 'Già inviato a {email}.', footerBrand: '© 2026 LanguageTicket Learn · Live & Online', footerHours: 'Supporto (Cairo): 8–12 e 15–21', crumbRoot: 'Learn Hub', allHubsHeading: 'Esplora per ruolo', featuredHeading: 'Guide principali', mainSite: 'Sito', appLabel: 'App', teachLabel: 'Insegna', supportLabel: 'Supporto', saveLabel: 'Salva', savedLabel: 'Salvato', copyLabel: 'Copia', copiedLabel: 'Copiato!', noResults: 'Nessun risultato.', allTracks: 'Tutti i temi',
  },
  pt: {
    siteName: 'LanguageTicket Learn', badge: 'Learn Hub', navStudents: 'Alunos', navParents: 'Pais', navTeachers: 'Professores', navOrganizations: 'Empresas', navAffiliates: 'Afiliados', navCompare: 'Comparar', navCta: 'Teste CEFR grátis', allArticles: 'Todos os guias', searchPh: 'Buscar guias…', searchBtn: 'Buscar', darkLabel: 'Modo escuro',
    heroEyebrow: 'Biblioteca personalizada · 13 idiomas', heroTitle: 'Guias feitos para <em>o seu perfil</em>.', heroSub: 'Escolha seu papel e responda 3 perguntas para montar sua trilha.', heroPrimary: 'Montar trilha →', heroSecondary: 'Todos os guias',
    quizTitle: 'Monte sua trilha de leitura', quizSub: 'Escolha seu perfil e responda 3 perguntas rápidas.', quizStep1: '1/2 · Quem é você?', quizStep2: '2/2 · Personalização', quizResultTitle: 'Sua trilha inicial', quizReset: 'Trocar papel', quizOpenHub: 'Abrir hub →', quizGetOffer: 'Cupom de 10%', quizGetKit: 'Receber kit grátis',
    personas: { students: { label: 'Alunos e Adultos', short: 'Alunos', desc: 'Conversação, inglês corporativo, IELTS e CEFR A0–C2.' }, parents: { label: 'Pais e Crianças', short: 'Pais', desc: 'Fônica (6–15), segurança e carteira familiar.' }, teachers: { label: 'Professores', short: 'Professores', desc: 'Slides prontos sem preparo não remunerado.' }, organizations: { label: 'Empresas e RH', short: 'Empresas', desc: 'Créditos em grupo, CSV e auditoria CEFR.' }, affiliates: { label: 'Afiliados e Parceiros', short: 'Afiliados', desc: 'Comissões, playbooks e vouchers -15%.' }, compare: { label: 'Comparativos', short: 'Comparar', desc: '12 comparativos honestos e guias de troca.' } },
    tracks: {}, tocHeading: 'Nesta página', readMin: 'min de leitura', bestFor: 'Indicado para', faqHeading: 'Perguntas frequentes', relatedHeading: 'Continue lendo', ctaTitle: '60 minutos ao vivo', ctaBody: 'Avaliação CEFR grátis de 30 min. Individual ($7), Duo ($6), Trio ($5), Quad ($4).', ctaPrimary: 'Criar conta grátis →', ctaSecondary: '312 visuais grátis',
    popupPill: '10% off · Google', popupTitle: 'Ganhe {pct}% no 1º pacote', popupSub: 'Confirme com Google (só e-mail, sem acesso à agenda).', popupKitTitle: 'Kit gratuito {role}', popupKitSub: 'Confirme com Google para receber os materiais.', popupGoogleBtn: 'Continuar com Google', popupOptIn: 'Enviar dicas ocasionais (opcional)', popupNoSpam: 'Sem marketing automático.', popupDismiss: 'Continuar lendo', popupDoneTitle: 'Confira seu e-mail!', popupDoneBody: 'Enviado para {email}. Também na sua carteira.', popupExistingTitle: 'Já resgatado', popupExistingBody: 'Já emitido para {email}.', footerBrand: '© 2026 LanguageTicket Learn · Live & Online', footerHours: 'Suporte (Cairo): 8h–12h e 15h–21h', crumbRoot: 'Learn Hub', allHubsHeading: 'Explorar por perfil', featuredHeading: 'Guias principais', mainSite: 'Site', appLabel: 'App', teachLabel: 'Ensinar', supportLabel: 'Suporte', saveLabel: 'Salvar', savedLabel: 'Salvo', copyLabel: 'Copiar', copiedLabel: 'Copiado!', noResults: 'Sem resultados.', allTracks: 'Todos os temas',
  },
  tr: {
    siteName: 'LanguageTicket Learn', badge: 'Learn Hub', navStudents: 'Öğrenciler', navParents: 'Veliler', navTeachers: 'Eğitmenler', navOrganizations: 'Kurumlar', navAffiliates: 'Ortaklar', navCompare: 'Karşılaştır', navCta: 'Ücretsiz CEFR Testi', allArticles: 'Tüm Rehberler', searchPh: 'Rehber ara…', searchBtn: 'Ara', darkLabel: 'Karanlık mod',
    heroEyebrow: 'Kişiselleştirilmiş Kütüphane · 13 Dil', heroTitle: '<em>Size göre</em> hazırlanmış rehberler.', heroSub: 'Rolünüzü seçin, 3 kısa soruyu yanıtlayın ve okuma planınızı hemen görün.', heroPrimary: 'Planımı Oluştur →', heroSecondary: 'Tüm Rehberler',
    quizTitle: 'Kişisel Rehber Yolunuz', quizSub: 'Rolünüzü seçip 3 soruyu yanıtlayın.', quizStep1: '1/2 · Kimsiniz?', quizStep2: '2/2 · Hızlı seçim', quizResultTitle: 'Önerilen Başlangıç Yolu', quizReset: 'Rol değiştir', quizOpenHub: 'Bölümü aç →', quizGetOffer: '%10 İndirim Kodu', quizGetKit: 'Ücretsiz Kit Al',
    personas: { students: { label: 'Öğrenciler ve Yetişkinler', short: 'Öğrenciler', desc: 'Konuşma, iş İngilizcesi, IELTS ve A0–C2 CEFR.' }, parents: { label: 'Veliler ve Çocuklar', short: 'Veliler', desc: 'Erken okuma (6–15), güvenlik ve aile cüzdanı.' }, teachers: { label: 'Eğitmenler', short: 'Eğitmenler', desc: 'Hazır slaytlar, ücretsiz hazırlık yok.' }, organizations: { label: 'Kurumlar ve İK', short: 'Kurumlar', desc: 'Ekip kredileri, CSV ve CEFR denetimi.' }, affiliates: { label: 'İş Ortakları', short: 'Ortaklar', desc: 'Komisyonlar ve %15 indirimli kuponlar.' }, compare: { label: 'Karşılaştırmalar', short: 'Karşılaştır', desc: '12 şeffaf platform karşılaştırması.' } },
    tracks: {}, tocHeading: 'İçindekiler', readMin: 'dk okuma', bestFor: 'Kimler için?', faqHeading: 'Sıkça Sorulan Sorular', relatedHeading: 'Bu yolda devam et', ctaTitle: '60 Dakika Canlı Pratik', ctaBody: 'Ücretsiz 30 dk CEFR testi. Bire bir ($7), Duo ($6), Trio ($5), Quad ($4).', ctaPrimary: 'Ücretsiz Başla →', ctaSecondary: '312 Ücretsiz Görsel',
    popupPill: '%10 · Google ile Al', popupTitle: 'İlk paketinizde %{pct} indirim', popupSub: 'Google ile doğrulayın (yalnızca e-posta, takvim erişimi yok).', popupKitTitle: 'Ücretsiz {role} Kiti', popupKitSub: 'Başlangıç rehberi için Google ile doğrulayın.', popupGoogleBtn: 'Google ile devam et', popupOptIn: 'Bana ara sıra ipuçları gönder (isteğe bağlı)', popupNoSpam: 'Otomatik pazarlama kaydı yapılmaz.', popupDismiss: 'Okumaya devam et', popupDoneTitle: 'E-postanızı kontrol edin!', popupDoneBody: '{email} adresine gönderildi.', popupExistingTitle: 'Zaten alındı', popupExistingBody: '{email} için daha önce verildi.', footerBrand: '© 2026 LanguageTicket Learn · Live & Online', footerHours: 'Destek (Kahire): 08–12 ve 15–21', crumbRoot: 'Learn Hub', allHubsHeading: 'Kullanıcı rolüne göre', featuredHeading: 'Öne Çıkan Rehberler', mainSite: 'Ana Site', appLabel: 'Uygulama', teachLabel: 'Öğret', supportLabel: 'Destek', saveLabel: 'Kaydet', savedLabel: 'Kaydedildi', copyLabel: 'Kopyala', copiedLabel: 'Kopyalandı!', noResults: 'Sonuç bulunamadı.', allTracks: 'Tüm başlıklar',
  },
  ru: {
    siteName: 'LanguageTicket Learn', badge: 'Learn Hub', navStudents: 'Ученики', navParents: 'Родители', navTeachers: 'Учителя', navOrganizations: 'Компании', navAffiliates: 'Партнёры', navCompare: 'Сравнения', navCta: 'Бесплатный CEFR', allArticles: 'Все гиды', searchPh: 'Поиск статей…', searchBtn: 'Найти', darkLabel: 'Тёмная тема',
    heroEyebrow: 'Персональная библиотека · 13 языков', heroTitle: 'Гиды под <em>вашу роль</em>.', heroSub: 'Выберите роль и ответьте на 3 вопроса, чтобы получить персональный план чтения.', heroPrimary: 'Собрать план →', heroSecondary: 'Все гиды',
    quizTitle: 'Ваш персональный маршрут', quizSub: 'Выберите роль и ответьте на 3 вопроса.', quizStep1: '1/2 · Кто вы?', quizStep2: '2/2 · Быстрый выбор', quizResultTitle: 'С чего начать', quizReset: 'Сменить роль', quizOpenHub: 'Открыть раздел →', quizGetOffer: 'Скидка 10% через Google', quizGetKit: 'Получить набор',
    personas: { students: { label: 'Ученики и взрослые', short: 'Ученики', desc: 'Речь, бизнес-английский, IELTS и CEFR A0–C2.' }, parents: { label: 'Родители и дети', short: 'Родители', desc: 'Фоника (6–15), безопасность и семейный кошелёк.' }, teachers: { label: 'Преподаватели', short: 'Учителя', desc: 'Готовые слайды без неоплачиваемой подготовки.' }, organizations: { label: 'Компании и HR', short: 'Компании', desc: 'Пулы мест, CSV и аудит CEFR.' }, affiliates: { label: 'Партнёры', short: 'Партнёры', desc: 'Комиссии и ваучеры со скидкой 15%.' }, compare: { label: 'Сравнения', short: 'Сравнения', desc: '12 честных сравнений платформ.' } },
    tracks: {}, tocHeading: 'Содержание', readMin: 'мин чтения', bestFor: 'Для кого', faqHeading: 'Частые вопросы', relatedHeading: 'Далее по теме', ctaTitle: '60 минут живой практики', ctaBody: 'Бесплатный тест CEFR 30 мин. 1-на-1 ($7), Duo ($6), Trio ($5), Quad ($4).', ctaPrimary: 'Начать бесплатно →', ctaSecondary: '312 бесплатных карточек',
    popupPill: '−10% · Google', popupTitle: 'Скидка {pct}% на первый пакет', popupSub: 'Войдите через Google (только email, без доступа к календарю).', popupKitTitle: 'Набор для роли {role}', popupKitSub: 'Подтвердите Google, чтобы получить гид.', popupGoogleBtn: 'Продолжить с Google', popupOptIn: 'Присылать полезные гиды (необязательно)', popupNoSpam: 'Без автоматической подписки на рассылку.', popupDismiss: 'Продолжить чтение', popupDoneTitle: 'Проверьте почту!', popupDoneBody: 'Отправлено на {email}. Доступно в кошельке.', popupExistingTitle: 'Уже получено', popupExistingBody: 'Код уже отправлен на {email}.', footerBrand: '© 2026 LanguageTicket Learn · Live & Online', footerHours: 'Поддержка (Каир): 8–12 и 15–21', crumbRoot: 'Learn Hub', allHubsHeading: 'По ролям', featuredHeading: 'Главные гиды', mainSite: 'Сайт', appLabel: 'Приложение', teachLabel: 'Преподавать', supportLabel: 'Поддержка', saveLabel: 'Сохранить', savedLabel: 'Сохранено', copyLabel: 'Копировать', copiedLabel: 'Скопировано!', noResults: 'Ничего не найдено.', allTracks: 'Все разделы',
  },
  'zh-CN': {
    siteName: 'LanguageTicket Learn', badge: '学习中心', navStudents: '学生', navParents: '家长', navTeachers: '教师', navOrganizations: '企业机构', navAffiliates: '合作伙伴', navCompare: '平台对比', navCta: '免费 CEFR 测评', allArticles: '全部指南', searchPh: '搜索主题或级别…', searchBtn: '搜索', darkLabel: '深色模式',
    heroEyebrow: '个性化英语学习库 · 13 种语言', heroTitle: '为<em>你的角色</em>定制指南。', heroSub: '选择你的身份并回答 3 个小问题，即刻生成专属阅读路线。', heroPrimary: '生成路线 →', heroSecondary: '浏览全部指南',
    quizTitle: '定制专属学习路线', quizSub: '选择身份并回答 3 个快速问题。', quizStep1: '第 1/2 步 · 你是谁？', quizStep2: '第 2/2 步 · 快速匹配', quizResultTitle: '为你推荐的起点', quizReset: '切换身份', quizOpenHub: '打开频道 →', quizGetOffer: '领 9 折优惠码', quizGetKit: '领取免费资料包',
    personas: { students: { label: '学生与成人', short: '学生', desc: '口语、商务英语、雅思与 CEFR A0–C2。' }, parents: { label: '家长与儿童', short: '家长', desc: '自然拼读（6–15岁）、安全课堂与家庭钱包。' }, teachers: { label: '英语教师', short: '教师', desc: '现成课件，拒绝无偿备课。' }, organizations: { label: '企业与 HR', short: '企业机构', desc: '团队席位池、CSV 导入与 CEFR 评估。' }, affiliates: { label: '推广伙伴', short: '合作伙伴', desc: '透明佣金与 85 折代金券。' }, compare: { label: '平台对比', short: '对比', desc: '12 家平台客观对比与切换指南。' } },
    tracks: {}, tocHeading: '本文目录', readMin: '分钟阅读', bestFor: '适合人群', faqHeading: '常见问题', relatedHeading: '继续阅读', ctaTitle: '完整 60 分钟真人实时课', ctaBody: '含免费 30 分钟 CEFR 测评。一对一 ($7)、双人 ($6)、三人 ($5)、四人 ($4)。', ctaPrimary: '免费注册 →', ctaSecondary: '312 张免费图卡',
    popupPill: 'Google 登录领 9 折', popupTitle: '首个课时包立减 {pct}%', popupSub: '仅验证 Google 邮箱，不请求日历权限，一次性专属码直发邮箱。', popupKitTitle: '免费领取 {role} 欢迎包', popupKitSub: '通过 Google 验证即可获得启动清单。', popupGoogleBtn: '使用 Google 继续', popupOptIn: '偶尔向我发送精选学习指南（可选）', popupNoSpam: '未勾选则绝不订阅营销邮件。', popupDismiss: '暂不需要，继续阅读', popupDoneTitle: '请查收邮件！', popupDoneBody: '已发送至 {email}，也可在应用钱包内查看。', popupExistingTitle: '已领取', popupExistingBody: '{email} 已领取过该礼遇。', footerBrand: '© 2026 LanguageTicket Learn · Live & Online', footerHours: '客服（开罗时间）：每日 8–12 点、15–21 点', crumbRoot: '学习中心', allHubsHeading: '按身份探索', featuredHeading: '精选核心指南', mainSite: '主站', appLabel: '应用', teachLabel: '教学', supportLabel: '客服', saveLabel: '收藏', savedLabel: '已收藏', copyLabel: '复制链接', copiedLabel: '已复制', noResults: '未找到相关指南。', allTracks: '全部专题',
  },
  ja: {
    siteName: 'LanguageTicket Learn', badge: 'ラーンハブ', navStudents: '学習者', navParents: '保護者', navTeachers: '講師', navOrganizations: '法人・HR', navAffiliates: 'パートナー', navCompare: '比較', navCta: '無料CEFR診断', allArticles: '全ガイド', searchPh: 'トピックで検索…', searchBtn: '検索', darkLabel: 'ダークモード',
    heroEyebrow: 'ユーザー別英語学習ライブラリ · 13言語', heroTitle: '<em>あなたの立場</em>に合うガイド。', heroSub: '役割を選んで3つの質問に答えるだけで、最適な記事ルートを提案します。', heroPrimary: 'ルートを作る →', heroSecondary: '全ガイドを見る',
    quizTitle: 'あなた専用の学習ルート', quizSub: '役割を選び3つの質問に答えてください。', quizStep1: '1/2 · あなたの立場は？', quizStep2: '2/2 · かんたん質問', quizResultTitle: 'おすすめスタート順', quizReset: '立場を変更', quizOpenHub: 'ハブを開く →', quizGetOffer: '10%オフを受け取る', quizGetKit: '無料キットを受け取る',
    personas: { students: { label: '学習者・大人', short: '学習者', desc: 'スピーキング、ビジネス、IELTS、CEFR A0–C2。' }, parents: { label: '保護者・子ども', short: '保護者', desc: 'フォニックス(6–15歳)、安全性、家族ウォレット。' }, teachers: { label: '講師', short: '講師', desc: '教材完備で無償準備ゼロ。' }, organizations: { label: '法人・人事', short: '法人・HR', desc: '席プール、CSV登録、CEFR診断。' }, affiliates: { label: 'パートナー', short: 'パートナー', desc: '報酬管理と15%割引バウチャー。' }, compare: { label: '他社比較', short: '比較', desc: '12プラットフォームの公平な比較。' } },
    tracks: {}, tocHeading: '目次', readMin: '分で読める', bestFor: '対象読者', faqHeading: 'よくある質問', relatedHeading: '関連ガイド', ctaTitle: '60分フルのライブ授業', ctaBody: '無料30分CEFR診断付き。個人($7)・2名($6)・3名($5)・4名($4)。', ctaPrimary: '無料で始める →', ctaSecondary: '無料教材312枚',
    popupPill: 'Googleで10%オフ', popupTitle: '初回パック {pct}% オフ', popupSub: 'Googleでメール確認のみ（カレンダー権限なし）。', popupKitTitle: '{role}向け無料キット', popupKitSub: 'Google認証でチェックリストをお届けします。', popupGoogleBtn: 'Googleで続ける', popupOptIn: '学習ガイドも時々受け取る（任意）', popupNoSpam: '同意なくメルマガ登録はされません。', popupDismiss: '閉じて読み続ける', popupDoneTitle: 'メールをご確認ください！', popupDoneBody: '{email} へ送信しました。', popupExistingTitle: '受け取り済み', popupExistingBody: '{email} へ発行済みです。', footerBrand: '© 2026 LanguageTicket Learn · Live & Online', footerHours: 'サポート（カイロ時間）：8–12時 / 15–21時', crumbRoot: 'ラーンハブ', allHubsHeading: '役割から探す', featuredHeading: '注目ガイド', mainSite: '公式サイト', appLabel: 'アプリ', teachLabel: '教える', supportLabel: 'サポート', saveLabel: '保存', savedLabel: '保存済', copyLabel: 'コピー', copiedLabel: '完了！', noResults: '見つかりませんでした。', allTracks: 'すべて',
  },
  ko: {
    siteName: 'LanguageTicket Learn', badge: '러닝 허브', navStudents: '학생', navParents: '학부모', navTeachers: '강사', navOrganizations: '기업·HR', navAffiliates: '파트너', navCompare: '비교', navCta: '무료 CEFR 진단', allArticles: '전체 가이드', searchPh: '주제 검색…', searchBtn: '검색', darkLabel: '다크 모드',
    heroEyebrow: '맞춤형 영어 학습 라이브러리 · 13개 언어', heroTitle: '<em>나에게 꼭 맞는</em> 가이드.', heroSub: '역할을 선택하고 3가지 질문에 답해 맞춤 읽기 경로를 받아보세요.', heroPrimary: '맞춤 경로 만들기 →', heroSecondary: '전체 보기',
    quizTitle: '나만의 시작 가이드', quizSub: '역할 선택 후 3문항에 답하세요.', quizStep1: '1/2 · 어떤 분이신가요?', quizStep2: '2/2 · 간단한 맞춤 설정', quizResultTitle: '추천 읽기 순서', quizReset: '역할 변경', quizOpenHub: '허브 열기 →', quizGetOffer: '10% 할인 코드 받기', quizGetKit: '무료 키트 받기',
    personas: { students: { label: '학생·성인', short: '학생', desc: '회화, 비즈니스, IELTS, CEFR A0–C2.' }, parents: { label: '학부모·키즈', short: '학부모', desc: '파닉스(6–15세), 안전 수업, 가족 지갑.' }, teachers: { label: '강사', short: '강사', desc: '준비된 슬라이드로 무급 준비 없음.' }, organizations: { label: '기업·HR', short: '기업·HR', desc: '좌석 풀, CSV 관리, CEFR 감사.' }, affiliates: { label: '제휴 파트너', short: '파트너', desc: '커미션과 15% 할인 바우처.' }, compare: { label: '플랫폼 비교', short: '비교', desc: '12개 플랫폼 객관적 비교.' } },
    tracks: {}, tocHeading: '목차', readMin: '분 읽기', bestFor: '추천 대상', faqHeading: '자주 묻는 질문', relatedHeading: '이어 읽기', ctaTitle: '60분 라이브 수업', ctaBody: '무료 30분 CEFR 진단 포함. 1:1($7), 듀오($6), 트리오($5), 쿼드($4).', ctaPrimary: '무료 시작 →', ctaSecondary: '무료 학습 자료',
    popupPill: 'Google 10% 할인', popupTitle: '첫 패키지 {pct}% 할인', popupSub: 'Google 이메일만 확인합니다(캘린더 권한 없음).', popupKitTitle: '{role} 무료 키트', popupKitSub: 'Google 인증으로 시작 가이드를 받으세요.', popupGoogleBtn: 'Google로 계속하기', popupOptIn: '가끔 학습 가이드 받기(선택)', popupNoSpam: '동의 없이 마케팅 메일을 보내지 않습니다.', popupDismiss: '계속 읽기', popupDoneTitle: '메일함을 확인하세요!', popupDoneBody: '{email}로 발송되었습니다.', popupExistingTitle: '이미 발급됨', popupExistingBody: '{email}로 이미 발송되었습니다.', footerBrand: '© 2026 LanguageTicket Learn · Live & Online', footerHours: '지원(카이로 시간): 08–12시, 15–21시', crumbRoot: '러닝 허브', allHubsHeading: '역할별 탐색', featuredHeading: '핵심 가이드', mainSite: '메인', appLabel: '앱', teachLabel: '강의', supportLabel: '지원', saveLabel: '저장', savedLabel: '저장됨', copyLabel: '복사', copiedLabel: '복사됨!', noResults: '결과 없음.', allTracks: '전체',
  },
  hi: {
    siteName: 'LanguageTicket Learn', badge: 'लर्न हब', navStudents: 'छात्र', navParents: 'अभिभावक', navTeachers: 'शिक्षक', navOrganizations: 'संगठन', navAffiliates: 'पार्टनर', navCompare: 'तुलना', navCta: 'मुफ़्त CEFR जांच', allArticles: 'सभी गाइड', searchPh: 'विषय खोजें…', searchBtn: 'खोजें', darkLabel: 'डार्क मोड',
    heroEyebrow: 'व्यक्तिगत अंग्रेज़ी लाइब्रेरी · 13 भाषाएँ', heroTitle: '<em>आपकी भूमिका</em> के अनुसार गाइड।', heroSub: 'अपनी भूमिका चुनें और 3 त्वरित प्रश्नों के उत्तर दें—हम आपके लिए सही गाइड क्रम चुनेंगे।', heroPrimary: 'मेरा रास्ता चुनें →', heroSecondary: 'सभी गाइड देखें',
    quizTitle: 'अपना पढ़ने का रास्ता बनाएं', quizSub: 'भूमिका चुनें और 3 सरल प्रश्नों के उत्तर दें।', quizStep1: '1/2 · आप कौन हैं?', quizStep2: '2/2 · त्वरित पसंद', quizResultTitle: 'आपकी शुरुआती सूची', quizReset: 'भूमिका बदलें', quizOpenHub: 'हब खोलें →', quizGetOffer: '10% छूट कोड पाएं', quizGetKit: 'मुफ़्त किट पाएं',
    personas: { students: { label: 'छात्र और वयस्क', short: 'छात्र', desc: 'स्पीकिंग, बिज़नेस, IELTS और CEFR A0–C2।' }, parents: { label: 'अभिभावक और बच्चे', short: 'अभिभावक', desc: 'फ़ोनिक्स (6–15), सुरक्षित कक्षाएँ और पारिवारिक वॉलेट।' }, teachers: { label: 'शिक्षक', short: 'शिक्षक', desc: 'तैयार स्लाइड्स और बिना अवैतनिक तैयारी के लाइव पढ़ाई।' }, organizations: { label: 'संगठन और HR', short: 'संगठन', desc: 'टीम सीट पूल, CSV और CEFR ऑडिट।' }, affiliates: { label: 'पार्टनर', short: 'पार्टनर', desc: 'कमीशन और 15% छूट वाउचर।' }, compare: { label: 'तुलना', short: 'तुलना', desc: '12 प्लेटफ़ॉर्म की ईमानदार तुलना।' } },
    tracks: {}, tocHeading: 'इस पृष्ठ पर', readMin: 'मिनट पढ़ें', bestFor: 'किसके लिए', faqHeading: 'अक्सर पूछे जाने वाले प्रश्न', relatedHeading: 'आगे पढ़ें', ctaTitle: '60 मिनट की लाइव कक्षाएँ', ctaBody: 'मुफ़्त 30-मिनट CEFR जांच। 1-ऑन-1 ($7), डुओ ($6), ट्रायो ($5), क्वाड ($4)।', ctaPrimary: 'मुफ़्त शुरू करें →', ctaSecondary: '312 मुफ़्त कार्ड',
    popupPill: 'Google से 10% छूट', popupTitle: 'पहले पैक पर {pct}% की छूट', popupSub: 'Google से ईमेल सत्यापित करें (कैलेंडर एक्सेस नहीं)।', popupKitTitle: 'मुफ़्त {role} किट', popupKitSub: 'स्टार्टर चेकलिस्ट पाने के लिए Google से जुड़ें।', popupGoogleBtn: 'Google के साथ जारी रखें', popupOptIn: 'कभी-कभी अध्ययन गाइड भेजें (वैकल्पिक)', popupNoSpam: 'बिना सहमति मार्केटिंग मेल नहीं।', popupDismiss: 'पढ़ना जारी रखें', popupDoneTitle: 'अपना इनबॉक्स जांचें!', popupDoneBody: '{email} पर भेजा गया।', popupExistingTitle: 'पहले से प्राप्त', popupExistingBody: '{email} पर पहले ही जारी किया गया।', footerBrand: '© 2026 LanguageTicket Learn · Live & Online', footerHours: 'सहायता (काहिरा समय): 8–12 और 15–21', crumbRoot: 'लर्न हब', allHubsHeading: 'भूमिका अनुसार खोजें', featuredHeading: 'मुख्य गाइड', mainSite: 'मुख्य साइट', appLabel: 'ऐप', teachLabel: 'पढ़ाएँ', supportLabel: 'सहायता', saveLabel: 'सहेजें', savedLabel: 'सहेजा गया', copyLabel: 'कॉपी', copiedLabel: 'कॉपी हुआ!', noResults: 'कोई परिणाम नहीं।', allTracks: 'सभी विषय',
  },
};

export const QUIZ_QUESTIONS = {
  students: [
    { key: 'goal', q: 'Main goal?', options: [['speaking', 'Speak confidently'], ['business', 'Job & business'], ['ielts', 'IELTS / exams'], ['foundations', 'Build from basics']] },
    { key: 'level', q: 'Current level?', options: [['beginner', 'A0–A2 Beginner'], ['intermediate', 'B1–B2 Intermediate'], ['advanced', 'C1–C2 Advanced'], ['unsure', 'Not sure yet']] },
    { key: 'format', q: 'Preferred pace?', options: [['private', '1-on-1 Private'], ['group', 'Small Duo/Trio/Quad'], ['self', 'Self-study guides first']] },
  ],
  parents: [
    { key: 'age', q: 'Child age?', options: [['6-10', 'Ages 6–10'], ['11-15', 'Ages 11–15'], ['multi', 'Multiple kids']] },
    { key: 'priority', q: 'Top priority?', options: [['phonics', 'Phonics & reading'], ['speaking', 'Confidence speaking'], ['school', 'School exams']] },
    { key: 'focus', q: 'Biggest question?', options: [['safety', 'Child safety & COPPA'], ['wallet', 'Shared credits & budget'], ['routine', 'Home practice tips']] },
  ],
  teachers: [
    { key: 'exp', q: 'Teaching stage?', options: [['new', 'New / getting certified'], ['mid', '1–3 years online'], ['senior', '4+ years experienced']] },
    { key: 'specialty', q: 'Who do you teach?', options: [['kids', 'Young learners'], ['adults', 'Adults & Business'], ['exams', 'IELTS / exam prep']] },
    { key: 'goal', q: 'What helps most now?', options: [['craft', 'Live lesson craft'], ['prep', 'Cut unpaid prep time'], ['career', 'Apply to teach']] },
  ],
  organizations: [
    { key: 'size', q: 'Team size?', options: [['small', '2–10 learners'], ['mid', '11–50 learners'], ['enterprise', '50+ learners']] },
    { key: 'need', q: 'Primary focus?', options: [['comms', 'Client communication'], ['ops', 'Support & operations'], ['exec', 'Leadership English']] },
    { key: 'billing', q: 'How do you buy?', options: [['egp', 'Local EGP / invoices'], ['usd', 'Global USD / seats'], ['pilot', 'Start with a pilot']] },
  ],
  affiliates: [
    { key: 'channel', q: 'Main channel?', options: [['social', 'Social / short video'], ['blog', 'Blog / SEO site'], ['community', 'Community / school']] },
    { key: 'audience', q: 'Core audience?', options: [['mena', 'Egypt & MENA'], ['global', 'Global learners'], ['b2b', 'Parents & HR']] },
    { key: 'focus', q: 'First step?', options: [['playbook', 'Content playbooks'], ['funnels', 'Conversion tips'], ['vouchers', '15% credit vouchers']] },
  ],
};

export function getUiCopy(lang) {
  const base = UI_I18N.en;
  const loc = UI_I18N[lang] || base;
  return {
    ...base,
    ...loc,
    personas: { ...base.personas, ...(loc.personas || {}) },
    tracks: { ...base.tracks, ...(loc.tracks || {}) },
  };
}

export function classifyArticle(slug, categoryFile = '', title = '') {
  const s = `${slug} ${categoryFile} ${title}`.toLowerCase();
  if (/vs-languageticket|platforms-compared|why-choose-languageticket|objections-rebuttals|switch-to-languageticket|private-vs-duo-trio-quad|languageticket-vs-|who-languageticket-teaches|why-60-minute/.test(s)) {
    const track = /languageticket-vs-/.test(s) ? 'switcher-guides'
      : (/-vs-languageticket/.test(s) ? 'peer-comparisons' : 'buyer-guides');
    return { persona: 'compare', track, tags: ['comparison', 'decision', 'formats'] };
  }
  if (/egypt|cairo|alexandria|giza|delta|mansoura|tanta|riyadh|jeddah|dubai|abu-dhabi|doha|kuwait|muscat|manama|gcc|mena|law-181|meeza/.test(s)) {
    if (/corporate|hr|team/.test(s)) return { persona: 'organizations', track: 'corporate-roi', tags: ['mena', 'corporate', 'hr'] };
    return { persona: 'compare', track: 'egypt-mena', tags: ['egypt', 'gcc', 'regional', 'egp'] };
  }
  if (/affiliate|partner-program|referral|commission|voucher|promo-link/.test(s)) {
    const track = /voucher|commission|rule|payout|brand/.test(s) ? 'program-vouchers'
      : (/seo|funnel|video|social|blog|email/.test(s) ? 'content-funnels' : 'audience-playbooks');
    return { persona: 'affiliates', track, tags: ['affiliate', 'partner', 'referral'] };
  }
  if (/corporate|hr-guide|seat-pool|csv-onboard|cohort|workforce|enterprise|b2b|l-and-d|training-roi|qr-invoice/.test(s)) {
    const track = /seat|csv|cohort/.test(s) ? 'cohorts-seats'
      : (/audit|cefr|benchmark/.test(s) ? 'cefr-auditing'
      : (/meeting|email|comms|presentation|client/.test(s) ? 'workplace-comms' : 'corporate-roi'));
    return { persona: 'organizations', track, tags: ['organization', 'hr', 'teams'] };
  }
  if (/parent|child|kid|young-learner|phonics|tween|teen|sibling|family-wallet|coppa|bilingual-arabic-english-kids|shy-children|digraph|short-vowel|screen-time/.test(s)) {
    const track = /coppa|safe/.test(s) ? 'safety-coppa'
      : (/wallet|credit|sibling|budget/.test(s) ? 'family-wallet'
      : (/tween|teen|ages-10-15|school-english/.test(s) ? 'teens-tweens'
      : (/bilingual|home|reading-home/.test(s) ? 'bilingual-home' : 'early-phonics')));
    return { persona: 'parents', track, tags: ['parents', 'kids', 'family'] };
  }
  if (/teach|teacher|educator|tefl|tesol|celta|unpaid-prep|pedagog|scaffolding|focus-on-form|corrective-feedback|task-based|communicative|differentiation|explicit-implicit|google-meet-online-classroom|lesson-pacing|small-group-duo-trio-quad-online-classes|category-teacher|category-teaching|category-online-teaching|category-english-teaching|category-edtech/.test(s)) {
    const track = /tefl|tesol|celta|career|apply|unpaid-prep|onboarding/.test(s) ? 'careers-onboarding'
      : (/deck|slide|design|pacing|course-design|project-based|video/.test(s) ? 'lesson-design'
      : (/ai|edtech|accessible|inclusive|asynchronous|tool|zoom|meet/.test(s) ? 'edtech-growth'
      : (/method|feedback|focus-on-form|explicit|implicit|communicative|task-based|scaffolding|grammar-in-context|assessment/.test(s) ? 'methodologies-assessment' : 'online-craft')));
    return { persona: 'teachers', track, tags: ['teachers', 'pedagogy', 'online'] };
  }
  if (/ielts|toefl|exam|cue-card|band-/.test(s)) {
    return { persona: 'students', track: 'ielts-exams', tags: ['ielts', 'exam', 'speaking'] };
  }
  if (/business|interview|star-method|salary|negotiation|meeting|presentation|email|remote|customer-service|phrasal-verb|work|career|healthcare|hospitality|engineer/.test(s)) {
    return { persona: 'students', track: 'business-career', tags: ['business', 'career', 'meetings'] };
  }
  if (/pronunciation|shadowing|word-stress|rhythm|intonation|speaking|small-talk|clarification|mental-translation|p-b-v-f|fluency/.test(s)) {
    return { persona: 'students', track: 'speaking-pronunciation', tags: ['speaking', 'pronunciation', 'fluency'] };
  }
  if (/cefr|placement|a0|a1|a2|b1|b2|c1|c2|diagnostic|can-do|assessment/.test(s)) {
    return { persona: 'students', track: 'cefr-foundations', tags: ['cefr', 'placement', 'level'] };
  }
  return { persona: 'students', track: 'study-habits', tags: ['habits', 'learning', 'study'] };
}
