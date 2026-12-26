'use client';

import type { Route } from 'next';
import Link from 'next/link';
import { useEffect } from 'react';

import { ArrowIcon, SparkIcon } from '@/components/ui/icons';
import { LocalizedText } from '@/components/ui/localized-text';
import { useKiraPreferences } from '@/components/ui/preferences';
import { siteCopy } from '@/content/site';
import { localizePath } from '@/lib/locale';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const copy = siteCopy.error;
  const { preferences } = useKiraPreferences();

  useEffect(() => {
    console.error(error.digest ? `Application error (${error.digest})` : 'Application error');
  }, [error]);

  return (
    <section className="notFound shell" role="alert">
      <SparkIcon />
      <p className="eyebrow"><span />{copy.eyebrow}</p>
      <h1><LocalizedText en={copy.title.en} ar={copy.title.ar} /></h1>
      <p><LocalizedText en={copy.description.en} ar={copy.description.ar} /></p>
      <div className="pageActions">
        <button type="button" className="button buttonPrimary" onClick={reset}>
          <LocalizedText en={copy.retry.en} ar={copy.retry.ar} />
        </button>
        <Link className="button buttonGhost" href={localizePath('/', preferences.language) as Route}>
          <LocalizedText en={copy.home.en} ar={copy.home.ar} /> <ArrowIcon />
        </Link>
      </div>
    </section>
  );
}
