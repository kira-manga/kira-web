'use client';

import { useCallback, useEffect, useState } from 'react';

import { LocalizedText } from '@/components/ui/localized-text';
import { AppScreen, useKiraPreferences } from '@/components/ui/preferences';
import { homeCopy } from '@/content/home';
import type { AppScreenKey } from '@/content/media';

import styles from './home.module.css';

type ScreenPosition = 'start' | 'center' | 'end' | 'hidden';

const screenOrder = homeCopy.screens.tabs.map((tab) => tab.key) satisfies AppScreenKey[];

function getScreenPosition(screen: AppScreenKey, activeScreen: AppScreenKey): ScreenPosition {
  const activeIndex = screenOrder.indexOf(activeScreen);
  const screenIndex = screenOrder.indexOf(screen);
  if (screenIndex === activeIndex) return 'center';
  if (screenIndex === (activeIndex - 1 + screenOrder.length) % screenOrder.length) return 'start';
  if (screenIndex === (activeIndex + 1) % screenOrder.length) return 'end';
  return 'hidden';
}

function getVisibleScreens(activeScreen: AppScreenKey): AppScreenKey[] {
  const activeIndex = screenOrder.indexOf(activeScreen);
  return [
    screenOrder[(activeIndex - 1 + screenOrder.length) % screenOrder.length],
    activeScreen,
    screenOrder[(activeIndex + 1) % screenOrder.length],
  ];
}

export function ReaderShowcase() {
  const copy = homeCopy.screens;
  const { preferences } = useKiraPreferences();
  const [activeScreen, setActiveScreen] = useState<AppScreenKey>('discover');
  const [loadedScreens, setLoadedScreens] = useState<Set<AppScreenKey>>(() => new Set(getVisibleScreens('discover')));
  const [isManuallyPaused, setIsManuallyPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocusWithin, setIsFocusWithin] = useState(false);
  const isPaused = isManuallyPaused || isHovered || isFocusWithin;
  const activeIndex = screenOrder.indexOf(activeScreen);
  const activeStory = copy.stories[activeScreen];

  const selectScreen = useCallback((nextScreen: AppScreenKey) => {
    setActiveScreen(nextScreen);
    setLoadedScreens((previous) => {
      const visible = getVisibleScreens(nextScreen);
      if (visible.every((key) => previous.has(key))) return previous;
      const updated = new Set(previous);
      for (const key of visible) updated.add(key);
      return updated;
    });
  }, []);

  useEffect(() => {
    if (isPaused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const timer = window.setTimeout(() => {
      const currentIndex = screenOrder.indexOf(activeScreen);
      selectScreen(screenOrder[(currentIndex + 1) % screenOrder.length]);
    }, 5000);

    return () => window.clearTimeout(timer);
  }, [activeScreen, isPaused, selectScreen]);

  return (
    <section className={styles.screensSection} id="inside-kira" aria-labelledby="screens-title">
      <div className={`${styles.sectionHeading} ${styles.screenHeading} shell`}>
        <div>
          <p className={styles.eyebrow}><span>02</span><LocalizedText en={copy.eyebrow.en} ar={copy.eyebrow.ar} /></p>
          <h2 id="screens-title">
            <LocalizedText
              en={<>{copy.title.lead.en}<br /><span>{copy.title.accent.en}</span></>}
              ar={<>{copy.title.lead.ar}<br /><span>{copy.title.accent.ar}</span></>}
            />
          </h2>
        </div>
      </div>

      <div
        className={`${styles.productWindow} shell`}
        data-paused={isPaused ? '' : undefined}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onFocusCapture={() => setIsFocusWithin(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setIsFocusWithin(false);
        }}
      >
        <div className={styles.windowBar}>
          <span className={styles.windowTitle}>{copy.windowTitle[preferences.language]}</span>
          <button
            type="button"
            className={styles.tourToggle}
            aria-pressed={isManuallyPaused}
            onClick={() => setIsManuallyPaused((current) => !current)}
          >
            <LocalizedText
              en={isManuallyPaused ? copy.resumeTour.en : copy.pauseTour.en}
              ar={isManuallyPaused ? copy.resumeTour.ar : copy.pauseTour.ar}
            />
          </button>
        </div>

        <div className={styles.screenTabs} role="group" aria-label={copy.switcherLabel[preferences.language]}>
          {copy.tabs.map((tab) => (
            <button
              className={activeScreen === tab.key ? styles.activeScreenTab : undefined}
              key={tab.key}
              type="button"
              aria-pressed={activeScreen === tab.key}
              onClick={() => selectScreen(tab.key)}
              onFocus={(event) => event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })}
            >
              <span>{tab.number}</span>
              <LocalizedText en={tab.label.en} ar={tab.label.ar} />
            </button>
          ))}
        </div>

        <div className={styles.windowGrid}>
          <div className={styles.windowStory} key={activeScreen}>
            <span className={styles.storyNumber}>{String(activeIndex + 1).padStart(2, '0')} / {String(screenOrder.length).padStart(2, '0')}</span>
            <p className={styles.storyLabel}><LocalizedText en={activeStory.label.en} ar={activeStory.label.ar} /></p>
            <h3><LocalizedText en={activeStory.title.en} ar={activeStory.title.ar} /></h3>
            <p><LocalizedText en={activeStory.description.en} ar={activeStory.description.ar} /></p>
            <div className={styles.storySignals}>
              {activeStory.signals.map((signal) => <span key={signal.en}><i /><LocalizedText en={signal.en} ar={signal.ar} /></span>)}
            </div>
          </div>

          {screenOrder.map((screen, index) => {
            const story = copy.stories[screen];
            const position = getScreenPosition(screen, activeScreen);
            return (
              <figure
                className={styles.appPanel}
                data-position={position}
                key={screen}
                aria-hidden={screen !== activeScreen}
              >
                <div className={styles.appPanelImage}><AppScreen screen={screen} load={loadedScreens.has(screen)} /></div>
                <figcaption>
                  <b>{String(index + 1).padStart(2, '0')}</b>
                  <span><LocalizedText en={story.caption.en} ar={story.caption.ar} /></span>
                </figcaption>
              </figure>
            );
          })}
        </div>
      </div>
    </section>
  );
}
