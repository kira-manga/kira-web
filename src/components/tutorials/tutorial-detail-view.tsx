import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { useId } from 'react';

import { ArrowIcon, BookIcon, CheckIcon } from '@/components/ui/icons';
import { LocalizedText } from '@/components/ui/localized-text';
import { TutorialMediaImage } from '@/components/tutorials/tutorial-media-image';
import { siteConfig } from '@/content/site';
import { tutorialsPageCopy } from '@/content/tutorials';
import type { Language } from '@/content/types';
import { buildAlternates, localizePath } from '@/lib/locale';
import { getTutorial, getTutorials, isValidTutorialSlug, type Tutorial, type TutorialMediaSlot } from '@/lib/tutorial-api';

import styles from '@/components/tutorials/tutorials.module.css';

export async function buildTutorialDetailMetadata(slug: string, locale: Language): Promise<Metadata> {
  const isArabic = locale === 'ar';
  const result = await getTutorial(slug);
  if (result.status !== 'ok') {
    return {
      title: isArabic ? tutorialsPageCopy.arabicMetadata.title : tutorialsPageCopy.metadata.title,
      robots: { index: false, follow: true },
    };
  }
  const siteName = isArabic ? siteConfig.arabicName : siteConfig.name;
  const title = result.data.title[locale];
  const description = result.data.summary[locale];
  const fullTitle = `${title} — ${siteName}`;
  const alternates = buildAlternates(`/tutorials/${result.data.slug}`, locale);
  const ogUrl = typeof alternates.canonical === 'string' ? alternates.canonical : `/tutorials/${result.data.slug}/`;

  return {
    title,
    description,
    alternates,
    openGraph: {
      type: 'article',
      locale: isArabic ? 'ar_AR' : 'en_US',
      alternateLocale: isArabic ? ['en_US'] : ['ar_AR'],
      url: ogUrl,
      siteName,
      title: fullTitle,
      description,
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
    },
  };
}

function TutorialMediaFrame({ media, compact = false }: { media: TutorialMediaSlot; compact?: boolean }) {
  const copy = tutorialsPageCopy.article;
  return (
    <figure className={compact ? `${styles.tutorialMedia} ${styles.compactMedia}` : styles.tutorialMedia}>
      <div className={styles.mediaBar}>
        <span><i /><i /><i /></span>
        <b><LocalizedText en={copy.mediaTitle.en} ar={copy.mediaTitle.ar} /></b>
        <em><i /> <LocalizedText en={copy.mediaStatus.en} ar={copy.mediaStatus.ar} /></em>
      </div>
      <div className={styles.mediaImage}><TutorialMediaImage media={media} priority={!compact} /></div>
      <figcaption><CheckIcon /><LocalizedText en={copy.mediaCaption.en} ar={copy.mediaCaption.ar} /></figcaption>
    </figure>
  );
}

export async function TutorialDetailView({ slug, locale = 'en' }: { slug: string; locale?: Language }) {
  if (!isValidTutorialSlug(slug)) notFound();
  const [tutorialResult, listResult] = await Promise.all([getTutorial(slug), getTutorials()]);
  if (tutorialResult.status === 'not-found') notFound();
  if (tutorialResult.status === 'unavailable') {
    return (
      <article className={styles.articlePage}>
        <div className={`${styles.articleLayout} shell`}>
          <div className={`${styles.articleContent} ${styles.emptyState} ${styles.articleUnavailable}`} aria-live="polite">
            <BookIcon />
            <h1><LocalizedText en={tutorialsPageCopy.article.unavailableTitle.en} ar={tutorialsPageCopy.article.unavailableTitle.ar} /></h1>
            <p><LocalizedText en={tutorialsPageCopy.article.unavailableDescription.en} ar={tutorialsPageCopy.article.unavailableDescription.ar} /></p>
            <Link className="button buttonPrimary" href={localizePath('/tutorials', locale) as Route}><LocalizedText en={tutorialsPageCopy.article.allTutorials.en} ar={tutorialsPageCopy.article.allTutorials.ar} /></Link>
          </div>
        </div>
      </article>
    );
  }

  const tutorial = tutorialResult.data;
  const tutorialList = listResult.status === 'ok' && listResult.data.length ? listResult.data : [tutorial];
  return <TutorialArticle tutorial={tutorial} tutorialList={tutorialList} locale={locale} />;
}

function TutorialArticle({
  tutorial,
  tutorialList,
  locale,
}: {
  tutorial: Tutorial;
  tutorialList: Tutorial[];
  locale: Language;
}) {
  const labelId = useId();
  const currentIndex = tutorialList.findIndex((item) => item.slug === tutorial.slug);
  const nextTutorial = tutorialList.length > 1 ? tutorialList[(Math.max(currentIndex, 0) + 1) % tutorialList.length] : null;
  const copy = tutorialsPageCopy.article;
  const tutorialsHref = localizePath('/tutorials', locale) as Route;
  const supportHref = localizePath('/support', locale) as Route;

  return (
    <article className={styles.articlePage}>
      <div className={`${styles.articleLayout} shell`}>
        <aside className={styles.articleSidebar} aria-labelledby={`${labelId}-tutorial-library`}>
          <span className={styles.srOnly} id={`${labelId}-tutorial-library`}>
            <LocalizedText en={copy.tutorialLibraryLabel.en} ar={copy.tutorialLibraryLabel.ar} />
          </span>
          <Link className={styles.sidebarHome} href={tutorialsHref}><BookIcon /><LocalizedText en={copy.allTutorials.en} ar={copy.allTutorials.ar} /></Link>
          <p><LocalizedText en={copy.quickGuides.en} ar={copy.quickGuides.ar} /></p>
          <nav aria-labelledby={`${labelId}-tutorial-library`}>
            {tutorialList.map((item, index) => {
              const isActive = item.slug === tutorial.slug;
              return (
                <Link
                  aria-current={isActive ? 'page' : undefined}
                  className={isActive ? styles.currentTutorial : undefined}
                  href={localizePath(`/tutorials/${item.slug}`, locale) as Route}
                  key={item.slug}
                >
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <LocalizedText en={item.title.en} ar={item.title.ar} />
                </Link>
              );
            })}
          </nav>
          <Link className={styles.sidebarSupport} href={supportHref}><LocalizedText en={copy.stillNeedHelp.en} ar={copy.stillNeedHelp.ar} /><span className={styles.sidebarSupportAction}><LocalizedText en={copy.openSupport.en} ar={copy.openSupport.ar} /> <ArrowIcon /></span></Link>
        </aside>

        <div className={styles.articleContent}>
          <header className={styles.articleHeader}>
            <nav className={styles.breadcrumbs} aria-labelledby={`${labelId}-tutorial-breadcrumb`}>
              <span className={styles.srOnly} id={`${labelId}-tutorial-breadcrumb`}>
                <LocalizedText en={copy.breadcrumbLabel.en} ar={copy.breadcrumbLabel.ar} />
              </span>
              <Link href={tutorialsHref}><LocalizedText en={copy.tutorials.en} ar={copy.tutorials.ar} /></Link>
              <span>/</span>
              <span><LocalizedText en={tutorial.category.label.en} ar={tutorial.category.label.ar} /></span>
            </nav>
            <div className={styles.articleMeta}>
              <LocalizedText en={<span>{tutorial.duration.en} · {tutorial.level.en}</span>} ar={<span>{tutorial.duration.ar} · {tutorial.level.ar}</span>} />
            </div>
            <h1><LocalizedText en={tutorial.title.en} ar={tutorial.title.ar} /></h1>
            <p><LocalizedText en={tutorial.introduction.en} ar={tutorial.introduction.ar} /></p>
          </header>

          <TutorialMediaFrame media={tutorial.cover} />

          <div className={styles.mobileOnPage}>
            <p><LocalizedText en={copy.inThisGuide.en} ar={copy.inThisGuide.ar} /></p>
            {tutorial.steps.map((step, index) => <a href={`#${step.id}`} key={step.id}>{index + 1}. <LocalizedText en={step.title.en} ar={step.title.ar} /></a>)}
          </div>

          <div className={styles.steps}>
            {tutorial.steps.map((step, index) => (
              <section id={step.id} className={styles.tutorialStep} key={step.id}>
                <div className={styles.stepNumber}>{String(index + 1).padStart(2, '0')}</div>
                <div className={styles.stepCopy}>
                  <p><LocalizedText en={`${copy.stepPrefix.en} ${index + 1}`} ar={`${copy.stepPrefix.ar} ${index + 1}`} /></p>
                  <h2><LocalizedText en={step.title.en} ar={step.title.ar} /></h2>
                  <div className={styles.stepBody}><LocalizedText en={step.body.en} ar={step.body.ar} /></div>
                  {step.tip ? <aside className={styles.tip}><span>✦</span><p><strong><LocalizedText en={copy.tipLabel.en} ar={copy.tipLabel.ar} /></strong><LocalizedText en={step.tip.en} ar={step.tip.ar} /></p></aside> : null}
                  {step.media ? <TutorialMediaFrame media={step.media} compact /> : null}
                </div>
              </section>
            ))}
          </div>

          {nextTutorial ? (
            <section className={styles.nextGuide}>
              <p><LocalizedText en={copy.continueLearning.en} ar={copy.continueLearning.ar} /></p>
              <Link href={localizePath(`/tutorials/${nextTutorial.slug}`, locale) as Route}><span><LocalizedText en={nextTutorial.title.en} ar={nextTutorial.title.ar} /></span><ArrowIcon /></Link>
            </section>
          ) : null}
        </div>

        <aside className={styles.articleToc} aria-labelledby={`${labelId}-tutorial-toc`}>
          <p id={`${labelId}-tutorial-toc`}><LocalizedText en={copy.inThisGuide.en} ar={copy.inThisGuide.ar} /></p>
          <nav aria-labelledby={`${labelId}-tutorial-toc`}>
            {tutorial.steps.map((step, index) => <a href={`#${step.id}`} key={step.id}><span>{String(index + 1).padStart(2, '0')}</span><LocalizedText en={step.title.en} ar={step.title.ar} /></a>)}
          </nav>
          <span className={styles.tocTime}><i /> <LocalizedText en={`${tutorial.duration.en} ${copy.readSuffix.en}`} ar={`${copy.readSuffix.ar} ${tutorial.duration.ar}`} /></span>
        </aside>
      </div>
    </article>
  );
}
