export const siteConfig = {
  name: 'Kira Manga',
  arabicName: 'كيرا مانجا',
  shortName: 'Kira',
  wordmarkSuffix: 'Manga',
  url: 'https://kiramanga.me',
  themeColor: '#0c0d11',
  metadata: {
    title: 'Kira Manga — Manga. Undisturbed.',
    description: 'A focused manga reader for Android and iOS with local libraries, offline chapters, backups, and multilingual reading tools.',
    openGraphDescription: 'Your library, offline chapters, backups, and multilingual reading tools in one focused manga reader.',
    shortDescription: 'A focused manga reader for Android and iOS.',
  },
  arabicMetadata: {
    title: 'كيرا مانجا — المانجا، بلا تشويش.',
    description: 'قارئ مانجا هادئ لأندرويد وiOS بمكتبة محلية، فصول دون إنترنت، نسخ احتياطية، وأدوات قراءة متعددة اللغات.',
    openGraphDescription: 'مكتبتك، الفصول دون إنترنت، النسخ الاحتياطية، وأدوات القراءة متعددة اللغات في قارئ مانجا واحد هادئ.',
    shortDescription: 'قارئ مانجا هادئ لأندرويد وiOS.',
  },
  socialCard: {
    alt: 'Kira Manga — Your manga universe',
    eyebrow: 'Kira Manga',
    title: 'Your manga',
    accent: 'universe.',
    description: 'Discover. Collect. Read beyond the ordinary.',
  },
} as const;

export const siteCopy = {
  skipLink: { en: 'Skip to content', ar: 'انتقل إلى المحتوى' },
  navigation: [
    { href: '/#features', label: { en: 'Product', ar: 'المنتج' } },
    { href: '/#inside-kira', label: { en: 'Inside Kira', ar: 'داخل كيرا' } },
    { href: '/tutorials', label: { en: 'Tutorials', ar: 'الشروحات' } },
    { href: '/support', label: { en: 'Support', ar: 'الدعم' } },
  ],
  header: {
    navigationLabel: { en: 'Main navigation', ar: 'التنقل الرئيسي' },
    primaryLinksLabel: { en: 'Primary links', ar: 'الروابط الرئيسية' },
    menuLabel: { en: 'Toggle navigation', ar: 'فتح قائمة التنقل أو إغلاقها' },
    homeLinkSuffix: { en: 'home', ar: 'الصفحة الرئيسية' },
    cta: { en: 'Start reading', ar: 'ابدأ القراءة' },
  },
  preferences: {
    useLightTheme: { en: 'Use light theme', ar: 'استخدام المظهر الفاتح' },
    useDarkTheme: { en: 'Use dark theme', ar: 'استخدام المظهر الداكن' },
    switchToEnglish: { en: 'Switch to English', ar: 'التبديل إلى الإنجليزية' },
    switchToArabic: { en: 'Switch to Arabic', ar: 'التبديل إلى العربية' },
    liveScreenAlt: { en: 'Kira Discover screen', ar: 'شاشة اكتشف في كيرا' },
    languageToggle: { english: 'EN', arabic: 'ع' },
  },
  footer: {
    title: { en: 'Keep the story.\nLose the noise.', ar: 'احتفظ بالقصة.\nواترك الضوضاء.' },
    description: {
      en: 'A focused manga reader for discovery, offline chapters, and a library that stays yours.',
      ar: 'قارئ مانجا هادئ للاكتشاف والفصول دون إنترنت ومكتبة تبقى لك.',
    },
    productLabel: { en: 'Product', ar: 'المنتج' },
    legalLabel: { en: 'Legal', ar: 'قانوني' },
    productLinks: [
      { href: '/activate', label: { en: 'Start reading', ar: 'ابدأ القراءة' } },
      { href: '/tutorials', label: { en: 'Tutorials', ar: 'الشروحات' } },
      { href: '/guide', label: { en: 'Quick-start guide', ar: 'دليل البدء السريع' } },
      { href: '/support', label: { en: 'Support', ar: 'الدعم' } },
    ],
    legalLinks: [
      { href: '/privacy', label: { en: 'Privacy', ar: 'الخصوصية' } },
      { href: '/terms', label: { en: 'Terms', ar: 'الشروط' } },
      { href: '/takedown', label: { en: 'Takedown', ar: 'إزالة المحتوى' } },
      { href: '/data-deletion', label: { en: 'Data deletion', ar: 'حذف البيانات' } },
    ],
    bottomCta: { en: 'Start reading', ar: 'ابدأ القراءة' },
  },
  documents: {
    englishOnlyNotice: 'هذه الصفحة المرجعية متاحة حاليًا باللغة الإنجليزية لضمان دقة الإرشادات والنصوص القانونية.',
    onThisPage: { en: 'On this page', ar: 'في هذه الصفحة' },
  },
  notFound: {
    eyebrow: '404',
    title: { en: 'This page slipped between chapters.', ar: 'ضاعت هذه الصفحة بين الفصول.' },
    description: { en: 'The link may be outdated, or the page may have moved.', ar: 'قد يكون الرابط قديمًا، أو ربما انتقلت الصفحة.' },
    cta: { en: 'Back to Kira', ar: 'العودة إلى كيرا' },
  },
  error: {
    eyebrow: '500',
    title: { en: 'Something interrupted this page.', ar: 'حدث خطأ أوقف عرض هذه الصفحة.' },
    description: {
      en: 'Try reloading this view, or return to the Kira home page.',
      ar: 'حاول إعادة تحميل هذه الصفحة، أو عُد إلى الصفحة الرئيسية لكيرا.',
    },
    retry: { en: 'Try again', ar: 'أعد المحاولة' },
    home: { en: 'Back to Kira', ar: 'العودة إلى كيرا' },
  },
} as const;
