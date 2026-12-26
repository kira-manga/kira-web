import type { Metadata, Route } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';

import { ArrowIcon, SparkIcon } from '@/components/ui/icons';
import { LocalizedText } from '@/components/ui/localized-text';
import { siteCopy } from '@/content/site';
import { LOCALE_HEADER, localizePath, parseLocaleHeader } from '@/lib/locale';

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const locale = parseLocaleHeader(requestHeaders.get(LOCALE_HEADER));

  return {
    title: siteCopy.notFound.title[locale],
    description: siteCopy.notFound.description[locale],
    robots: { index: false, follow: true },
  };
}

export default async function NotFound() {
  const requestHeaders = await headers();
  const locale = parseLocaleHeader(requestHeaders.get(LOCALE_HEADER));
  const copy = siteCopy.notFound;

  return (
    <section className="notFound shell">
      <SparkIcon />
      <p className="eyebrow"><span />{copy.eyebrow}</p>
      <h1><LocalizedText en={copy.title.en} ar={copy.title.ar} /></h1>
      <p><LocalizedText en={copy.description.en} ar={copy.description.ar} /></p>
      <Link className="button buttonPrimary" href={localizePath('/', locale) as Route}><LocalizedText en={copy.cta.en} ar={copy.cta.ar} /> <ArrowIcon /></Link>
    </section>
  );
}
