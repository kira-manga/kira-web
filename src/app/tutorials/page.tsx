import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';

import { ArrowIcon, BookIcon, CheckIcon } from '@/components/ui/icons';
import { LocalizedText } from '@/components/ui/localized-text';
import { TutorialLibrary } from '@/components/tutorials/tutorial-library';
import { media } from '@/content/media';
import { siteConfig } from '@/content/site';
import { tutorialsPageCopy } from '@/content/tutorials';
import {
  getTutorialCategories,
  getTutorials,
  type TutorialLibraryCategory,
  type TutorialLibraryItem,
} from '@/lib/tutorial-api';

import styles from '@/components/tutorials/tutorials.module.css';

const fullTitle = `${tutorialsPageCopy.metadata.title} — ${siteConfig.name}`;

export const metadata: Metadata = {
  title: tutorialsPageCopy.metadata.title,
  description: tutorialsPageCopy.metadata.description,
  alternates: { canonical: '/tutorials' },
  openGraph: {
    type: 'website',
    url: '/tutorials/',
    siteName: siteConfig.name,
    title: fullTitle,
    description: tutorialsPageCopy.metadata.description,
  },
  twitter: {
    card: 'summary_large_image',
    title: fullTitle,
    description: tutorialsPageCopy.metadata.description,
  },
};

export default async function TutorialsPage() {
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
            <Link className="button buttonGhost" href="/support"><LocalizedText en={copy.supportCta.en} ar={copy.supportCta.ar} /></Link>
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
          <TutorialLibrary tutorials={tutorials} categories={categories} />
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
