import type { Metadata } from 'next';

import { siteConfig } from '@/content/site';
import type { Language } from '@/content/types';
import { buildAlternates } from '@/lib/locale';

export interface DocumentMetadata {
  title: string;
  description: string;
  canonical: `/${string}`;
}

const arabicDocumentMetadata: Record<string, { title: string; description: string }> = {
  '/activate': {
    title: 'تفعيل كيرا',
    description: 'افتح رابط التفعيل في تطبيق كيرا مانجا أو أكمل التفعيل يدويًا في بضع خطوات سريعة.',
  },
  '/guide': {
    title: 'دليل البدء السريع',
    description: 'ابدأ استخدام كيرا مانجا خلال دقائق: أنشئ مكتبتك، نزّل الفصول، واضبط القارئ بسهولة.',
  },
  '/support': {
    title: 'الدعم والمساعدة',
    description: 'تواصل مع دعم كيرا مانجا للاستفسارات، حل المشكلات التقنية، وبلاغات المحتوى والخصوصية.',
  },
  '/privacy': {
    title: 'سياسة الخصوصية',
    description: 'سياسة الخصوصية لتطبيق وموقع كيرا مانجا (النص القانوني المرجعي متاح بالإنجليزية).',
  },
  '/terms': {
    title: 'شروط الاستخدام',
    description: 'شروط استخدام تطبيق وموقع كيرا مانجا (النص القانوني المرجعي متاح بالإنجليزية).',
  },
  '/takedown': {
    title: 'إزالة المحتوى وحقوق النشر',
    description: 'إرشادات تقديم طلبات إزالة المحتوى وحقوق النشر في كيرا مانجا.',
  },
  '/data-deletion': {
    title: 'حذف البيانات',
    description: 'تعرّف على كيفية حذف بيانات القراءة المحلية وطلب حذف بيانات التواصل في كيرا مانجا.',
  },
};

export type InlineToken =
  | { kind: 'strong'; text: string }
  | { kind: 'code'; text: string }
  | { kind: 'link'; text: string; href: string }
  | { kind: 'break' };

export type RichText = readonly (string | InlineToken)[];

export type DocumentBlock =
  | { kind: 'paragraph'; content: RichText }
  | { kind: 'subheading'; text: string }
  | { kind: 'orderedList' | 'unorderedList'; items: readonly RichText[] }
  | { kind: 'notice'; warning?: boolean; content: RichText }
  | { kind: 'meta'; rows: readonly { label: string; value: RichText }[] }
  | { kind: 'banner'; title: string; description: string }
  | { kind: 'steps'; items: readonly { title: string; body: RichText }[] };

export interface DocumentSection {
  id?: string;
  number?: string;
  title: string;
  tocLabel?: string;
  blocks: readonly DocumentBlock[];
}

export interface DocumentPageContent {
  metadata: DocumentMetadata;
  hero: {
    eyebrow: string;
    title: string;
    intro: string;
    actions?: readonly {
      label: string;
      href: string;
      variant: 'primary' | 'ghost';
      arrow?: boolean;
    }[];
  };
  preface?: readonly DocumentBlock[];
  sections: readonly DocumentSection[];
  afterword?: readonly DocumentBlock[];
}

export const strong = (text: string): InlineToken => ({ kind: 'strong', text });
export const inlineCode = (text: string): InlineToken => ({ kind: 'code', text });
export const contentLink = (text: string, href: string): InlineToken => ({ kind: 'link', text, href });
export const lineBreak = (): InlineToken => ({ kind: 'break' });

export function createDocumentMetadata(
  { title, description, canonical }: DocumentMetadata,
  locale: Language = 'en',
): Metadata {
  const arabic = arabicDocumentMetadata[canonical];
  const resolvedTitle = locale === 'ar' && arabic ? arabic.title : title;
  const resolvedDescription = locale === 'ar' && arabic ? arabic.description : description;
  const siteName = locale === 'ar' ? siteConfig.arabicName : siteConfig.name;
  const fullTitle = `${resolvedTitle} — ${siteName}`;
  const alternates = buildAlternates(canonical, locale);
  const ogUrl = typeof alternates.canonical === 'string' ? alternates.canonical : canonical;

  return {
    title: resolvedTitle,
    description: resolvedDescription,
    alternates,
    openGraph: {
      type: 'website',
      locale: locale === 'ar' ? 'ar_AR' : 'en_US',
      alternateLocale: locale === 'ar' ? ['en_US'] : ['ar_AR'],
      url: ogUrl,
      siteName,
      title: fullTitle,
      description: resolvedDescription,
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description: resolvedDescription,
    },
  };
}
