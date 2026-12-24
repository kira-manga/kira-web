'use client';

import Link from 'next/link';
import { useEffect } from 'react';

import { ArrowIcon, SparkIcon } from '@/components/ui/icons';
import { LocalizedText } from '@/components/ui/localized-text';
import { siteCopy } from '@/content/site';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const copy = siteCopy.error;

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
        <Link className="button buttonGhost" href="/">
          <LocalizedText en={copy.home.en} ar={copy.home.ar} /> <ArrowIcon />
        </Link>
      </div>
    </section>
  );
}
