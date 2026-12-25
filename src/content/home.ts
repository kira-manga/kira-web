import type { LocalizedCountMessages } from '@/content/types';

export const homeCopy = {
  hero: {
    badge: { en: 'A calmer way to read', ar: 'طريقة أهدأ للقراءة' },
    title: {
      lead: { en: 'All your manga.', ar: 'كل المانجا التي تحبها.' },
      accent: { en: 'None of the noise.', ar: 'بلا ضوضاء.' },
    },
    intro: {
      en: 'Discover series, keep a local library, download chapters, and read in your language—inside one focused app.',
      ar: 'اكتشف السلاسل، وابنِ مكتبتك، وحمّل الفصول، واقرأ بلغتك—داخل تطبيق واحد مصمم للتركيز.',
    },
    primaryCta: { en: 'Start with Kira', ar: 'ابدأ مع كيرا' },
    secondaryCta: { en: 'Explore tutorials', ar: 'استكشف الشروحات' },
    proofLabel: { en: 'Kira product highlights', ar: 'مزايا كيرا' },
    proof: [
      { en: 'Android & iOS', ar: 'أندرويد وiOS' },
      { en: 'English & Arabic', ar: 'العربية والإنجليزية' },
    ],
    previewLabel: { en: 'Kira app preview', ar: 'معاينة تطبيق كيرا' },
    devices: {
      android: {
        platform: 'ANDROID',
        caption: { en: 'Discover', ar: 'اكتشف' },
      },
      iphone: {
        platform: 'iPhone',
        caption: { en: 'Details & chapters', ar: 'التفاصيل والفصول' },
      },
    },
    tutorialKicker: { en: 'QUICK START · 4 MIN', ar: 'بدء سريع · ٤ دقائق' },
    tutorialTitle: { en: 'From setup to first chapter', ar: 'من الإعداد إلى أول فصل' },
  },
  features: {
    eyebrow: { en: 'THE READING STACK', ar: 'تجربة القراءة' },
    title: {
      lead: { en: 'From “what should I read?”', ar: 'من «ماذا أقرأ؟»' },
      accent: { en: 'to the last page.', ar: 'حتى الصفحة الأخيرة.' },
    },
    description: {
      en: 'Kira keeps discovery, progress, downloads, and language controls in one deliberate flow. Nothing competes with the chapter.',
      ar: 'كيرا يجمع الاكتشاف والتقدّم والتنزيل وإعدادات اللغة في مسار واحد مدروس. لا شيء ينافس الفصل على انتباهك.',
    },
    items: [
      {
        icon: 'search',
        title: { en: 'Discover across sources', ar: 'اكتشف عبر المصادر' },
        description: {
          en: 'Move between enabled sources, search directly, and find something worth your next hour.',
          ar: 'تنقّل بين المصادر المفعّلة وابحث مباشرةً واعثر على ما يستحق ساعتك القادمة.',
        },
      },
      {
        icon: 'book',
        title: { en: 'A library that remembers', ar: 'مكتبة تتذكّر' },
        description: {
          en: 'Keep titles, chapter state, and reading progress together so returning feels instant.',
          ar: 'احتفظ بالعناوين وحالة الفصول وتقدّم القراءة معًا لتعود فورًا إلى مكانك.',
        },
      },
      {
        icon: 'download',
        title: { en: 'Chapters ready offline', ar: 'فصول جاهزة دون إنترنت' },
        description: {
          en: 'Download before the signal disappears and keep completed chapters available on your device.',
          ar: 'حمّل قبل أن تنقطع الشبكة واحتفظ بالفصول المكتملة جاهزة على جهازك.',
        },
      },
      {
        icon: 'globe',
        title: { en: 'Designed for your language', ar: 'مصمم للغتك' },
        description: {
          en: 'Multilingual UI and complete Arabic right-to-left behavior make every screen feel native.',
          ar: 'واجهة متعددة اللغات ودعم عربي كامل من اليمين إلى اليسار يجعل كل شاشة طبيعية.',
        },
      },
    ],
  },
  screens: {
    eyebrow: { en: 'INSIDE KIRA', ar: 'داخل كيرا' },
    title: {
      lead: { en: 'The interface is', ar: 'الواجهة نفسها' },
      accent: { en: 'the advertisement.', ar: 'هي الإعلان.' },
    },
    windowTitle: { en: 'KIRA / PRODUCT TOUR', ar: 'كيرا / جولة في التطبيق' },
    switcherLabel: { en: 'Choose a Kira screen preview', ar: 'اختر معاينة لشاشة كيرا' },
    pauseTour: { en: 'Pause tour', ar: 'إيقاف الجولة' },
    resumeTour: { en: 'Resume tour', ar: 'استئناف الجولة' },
    tabs: [
      { key: 'discover', number: '01', label: { en: 'Discover', ar: 'اكتشف' } },
      { key: 'history', number: '02', label: { en: 'History', ar: 'السجل' } },
      { key: 'library', number: '03', label: { en: 'Library', ar: 'المكتبة' } },
      { key: 'mangaDetails', number: '04', label: { en: 'Details', ar: 'التفاصيل' } },
      { key: 'notifications', number: '05', label: { en: 'Alerts', ar: 'الإشعارات' } },
      { key: 'settings', number: '06', label: { en: 'Settings', ar: 'الإعدادات' } },
    ],
    stories: {
      discover: {
        label: { en: 'DISCOVERY', ar: 'الاكتشاف' },
        title: { en: 'A home that gets you somewhere.', ar: 'واجهة توصلك لما تريد.' },
        description: {
          en: 'Switch sources, scan what is popular, catch the latest updates, or go straight to search.',
          ar: 'بدّل المصادر، وتصفّح الشائع، وتابع آخر التحديثات، أو انتقل مباشرةً إلى البحث.',
        },
        signals: [
          { en: 'Source switching', ar: 'تبديل المصادر' },
          { en: 'Latest updates', ar: 'آخر التحديثات' },
          { en: 'Quick save', ar: 'حفظ سريع' },
        ],
        caption: { en: 'Discover · popular titles and latest updates', ar: 'اكتشف · العناوين الشائعة وآخر التحديثات' },
      },
      history: {
        label: { en: 'HISTORY', ar: 'السجل' },
        title: { en: 'Pick up exactly where you stopped.', ar: 'عُد تمامًا إلى حيث توقفت.' },
        description: {
          en: 'Recent reading activity keeps the next chapter close without making you search for it again.',
          ar: 'يبقي نشاط القراءة الأخير الفصل التالي قريبًا من دون الحاجة إلى البحث عنه مجددًا.',
        },
        signals: [
          { en: 'Recent reads', ar: 'القراءات الأخيرة' },
          { en: 'Chapter progress', ar: 'تقدّم الفصول' },
          { en: 'Fast return', ar: 'عودة سريعة' },
        ],
        caption: { en: 'History · recent chapters and progress', ar: 'السجل · الفصول الأخيرة والتقدّم' },
      },
      library: {
        label: { en: 'LIBRARY', ar: 'المكتبة' },
        title: { en: 'Your saved series, kept in order.', ar: 'سلاسلك المحفوظة مرتبة دائمًا.' },
        description: {
          en: 'Browse saved manga, filter the collection, and see unread progress at a glance.',
          ar: 'تصفّح المانجا المحفوظة، وصفِّ مجموعتك، وشاهد تقدّم القراءة بنظرة واحدة.',
        },
        signals: [
          { en: 'Saved titles', ar: 'العناوين المحفوظة' },
          { en: 'Collection filters', ar: 'فلاتر المجموعة' },
          { en: 'Unread progress', ar: 'تقدّم غير المقروء' },
        ],
        caption: { en: 'Library · saved titles and reading state', ar: 'المكتبة · العناوين المحفوظة وحالة القراءة' },
      },
      mangaDetails: {
        label: { en: 'DETAILS', ar: 'التفاصيل' },
        title: { en: 'Every chapter, one tap away.', ar: 'كل فصل على بُعد لمسة.' },
        description: {
          en: 'Review a series, follow chapter progress, and download what you want to read offline.',
          ar: 'راجع تفاصيل السلسلة، وتابع تقدّم الفصول، وحمّل ما تريد قراءته دون إنترنت.',
        },
        signals: [
          { en: 'Series overview', ar: 'نظرة على السلسلة' },
          { en: 'Chapter list', ar: 'قائمة الفصول' },
          { en: 'Offline downloads', ar: 'تنزيل دون إنترنت' },
        ],
        caption: { en: 'Details · chapters, progress, downloads', ar: 'التفاصيل · الفصول والتقدّم والتنزيل' },
      },
      notifications: {
        label: { en: 'NOTIFICATIONS', ar: 'الإشعارات' },
        title: { en: 'New chapters without the noise.', ar: 'فصول جديدة بلا ضوضاء.' },
        description: {
          en: 'See meaningful updates for the series you follow and clear what you have already handled.',
          ar: 'شاهد التحديثات المهمة للسلاسل التي تتابعها وامسح ما انتهيت منه.',
        },
        signals: [
          { en: 'Chapter alerts', ar: 'تنبيهات الفصول' },
          { en: 'Focused updates', ar: 'تحديثات مركّزة' },
          { en: 'Easy cleanup', ar: 'تنظيف سهل' },
        ],
        caption: { en: 'Notifications · updates from followed series', ar: 'الإشعارات · تحديثات السلاسل المتابَعة' },
      },
      settings: {
        label: { en: 'SETTINGS', ar: 'الإعدادات' },
        title: { en: 'Make Kira work your way.', ar: 'اجعل كيرا يعمل بطريقتك.' },
        description: {
          en: 'Control downloads, privacy, appearance, storage, and sources from one clear place.',
          ar: 'تحكّم في التنزيل والخصوصية والمظهر والتخزين والمصادر من مكان واضح واحد.',
        },
        signals: [
          { en: 'Theme controls', ar: 'إعدادات المظهر' },
          { en: 'Privacy options', ar: 'خيارات الخصوصية' },
          { en: 'Storage tools', ar: 'أدوات التخزين' },
        ],
        caption: { en: 'Settings · theme, privacy, storage', ar: 'الإعدادات · المظهر والخصوصية والتخزين' },
      },
    },
  },
  tutorials: {
    eyebrow: { en: 'LEARN KIRA', ar: 'تعلّم كيرا' },
    title: {
      lead: { en: 'A clear answer before', ar: 'إجابة واضحة قبل' },
      accent: { en: 'you have to ask.', ar: 'أن تضطر للسؤال.' },
    },
    description: {
      en: 'Short, visual tutorials take you from setup to offline reading without burying the useful part.',
      ar: 'شروحات قصيرة وبصرية تنقلك من الإعداد إلى القراءة دون إنترنت من غير حشو.',
    },
    cta: { en: 'Browse every tutorial', ar: 'تصفّح كل الشروحات' },
    browserTitle: { en: 'Kira Help Center', ar: 'مركز مساعدة كيرا' },
    browserUrl: 'kiramanga.me/tutorials',
    sidebarMonogram: 'K',
    sidebarLabel: { en: 'GET STARTED', ar: 'ابدأ هنا' },
    listLabel: { en: 'QUICK GUIDES', ar: 'أدلة سريعة' },
    articleCount: {
      en: { one: '{count} article', other: '{count} articles' },
      ar: {
        zero: 'لا توجد مقالات',
        one: 'مقال واحد',
        two: 'مقالان',
        few: '{count} مقالات',
        many: '{count} مقالًا',
        other: '{count} مقال',
      },
    } satisfies LocalizedCountMessages,
    unavailable: { en: 'Tutorial previews are temporarily unavailable.', ar: 'معاينات الشروحات غير متاحة مؤقتًا.' },
  },
  finalCta: {
    eyebrow: { en: 'YOUR NEXT CHAPTER', ar: 'فصلك التالي' },
    title: {
      lead: { en: 'Closer than', ar: 'أقرب مما' },
      accent: { en: 'it looks.', ar: 'تتخيّل.' },
    },
    description: {
      en: 'Open Kira on your phone, choose the sources you want, and make the next chapter the only thing on screen.',
      ar: 'افتح كيرا على هاتفك، واختر مصادرك، واجعل الفصل التالي هو الشيء الوحيد على الشاشة.',
    },
    primaryCta: { en: 'Start reading', ar: 'ابدأ القراءة' },
    secondaryCta: { en: 'View tutorials', ar: 'شاهد الشروحات' },
    note: {
      en: 'No account or payment is required to reveal Sources management.',
      ar: 'لا يلزم حساب أو دفع لإظهار إدارة المصادر.',
    },
    index: 'KIRA / 2026',
  },
} as const;
