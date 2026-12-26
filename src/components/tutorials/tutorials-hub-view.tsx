import type { Metadata, Route } from 'next';
import Image from 'next/image';
import Link from 'next/link';

import { ArrowIcon, BookIcon, CheckIcon } from '@/components/ui/icons';
import { LocalizedText } from '@/components/ui/localized-text';
import { TutorialLibrary } from '@/components/tutorials/tutorial-library';
import { media } from '@/content/media';
import { siteConfig } from '@/content/site';
import { tutorialsPageCopy } from '@/content/tutorials';
import type { Language } from '@/content/types';
import { buildAlternates, localizePath } from '@/lib/locale';
import {
  getTutorialCategories,
  getTutorials,
  type TutorialLibraryCategory,
  type TutorialLibraryItem,
} from '@/lib/tutorial-api';

import styles from '@/components/tutorials/tutorials.module.css';

export function buildTutorialsHubMetadata(locale: Language): Metadata {
  const isArabic = locale === 'ar';
  const copy = isArabic ? tutorialsPageCopy.arabicMetadata : tutorialsPageCopy.metadata;
  const siteName = isArabic ? siteConfig.arabicName : siteConfig.name;
  const fullTitle = `${copy.title} — ${siteName}`;
  const alternates = buildAlternates('/tutorials', locale);

  return {
    title: copy.title,
    description: copy.description,
    alternates,
    openGraph: {
      type: 'website',
      locale: isArabic ? 'ar_AR' : 'en_US',
      alternateLocale: isArabic ? ['en_US'] : ['ar_AR'],
      url: isArabic ? '/ar/tutorials/' : '/tutorials/',
      siteName,
      title: fullTitle,
      description: copy.description,
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description: copy.description,
    },
  };
}

export async function TutorialsHubView({ locale = 'en' }: { locale?: Language }) {
  const copy = tutorialsPageCopy.hero;
  const logo = media.brand.logo;
  const [tutorialResult, categoryResult] = await Promise.all([getTutorials(), getTutorialCategories()]);
  const available = tutorialResult.status === 'ok' && categoryResult.status === 'ok';
  const tutorials: TutorialLibraryItem[] = available
    ? tutorialResult.data.map((item) => ({
        slug: item.slug,
        category: { slug: item.category.slug, label: item.category.label },
        title: item.title,
        summary: item.summary,
        duration: item.duration,
        level: item.level,
        cover: item.cover,
        stepCount: item.steps.length,
      }))
    : [];
  const categories: TutorialLibraryCategory[] = available
    ? categoryResult.data.map((item) => ({ slug: item.slug, label: item.label }))
    : [];

  return (
    <div className={styles.tutorialsPage}>
      <section className={styles.hubHero} aria-labelledby="tutorials-title">
        <div className={styles.hubGlow} aria-hidden="true" />
        <Image className={styles.hubMark} src={logo.src} alt="" width={logo.width} height={logo.height} priority unoptimized />
        <div className={`${styles.hubHeroInner} shell`}>
          <p className={styles.hubEyebrow}><BookIcon /><LocalizedText en={copy.eyebrow.en} ar={copy.eyebrow.ar} /></p>
          <h1 id="tutorials-title">
            <LocalizedText
              en={<>{copy.title.lead.en}<br /><span>{copy.title.accent.en}</span></>}
              ar={<>{copy.title.lead.ar}<br /><span>{copy.title.accent.ar}</span></>}
            />
          </h1>
          <p><LocalizedText en={copy.description.en} ar={copy.description.ar} /></p>
          <div className={styles.hubActions}>
            <a className="button buttonPrimary" href="#tutorial-library-title"><LocalizedText en={copy.browseCta.en} ar={copy.browseCta.ar} /> <ArrowIcon /></a>
            <Link className="button buttonGhost" href={localizePath('/support', locale) as Route}><LocalizedText en={copy.supportCta.en} ar={copy.supportCta.ar} /></Link>
          </div>
          <div className={styles.hubProof}>
            {copy.proof.map((item) => (
              <span key={item.en}><CheckIcon /><LocalizedText en={item.en} ar={item.ar} /></span>
            ))}
          </div>
        </div>
      </section>

      <div className={`${styles.libraryShell} shell`} data-kira-tutorials={available ? 'available' : 'unavailable'}>
        {available ? (
          <TutorialLibrary tutorials={tutorials} categories={categories} locale={locale} />
        ) : (
          <section id="tutorial-library-title" className={styles.emptyState} aria-live="polite">
            <BookIcon />
            <h2><LocalizedText en={tutorialsPageCopy.library.unavailableTitle.en} ar={tutorialsPageCopy.library.unavailableTitle.ar} /></h2>
            <p><LocalizedText en={tutorialsPageCopy.library.unavailableDescription.en} ar={tutorialsPageCopy.library.unavailableDescription.ar} /></p>
          </section>
        )}
      </div>
    </div>
  );
}
