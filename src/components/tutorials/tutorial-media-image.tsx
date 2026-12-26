'use client';

import Image from 'next/image';

import { useHydrated, useKiraPreferences } from '@/components/ui/preferences';
import type { TutorialMediaSlot } from '@/lib/tutorial-api';

export function TutorialMediaImage({ media, priority = false }: { media: TutorialMediaSlot; priority?: boolean }) {
  const { preferences } = useKiraPreferences();
  const hydrated = useHydrated();
  const key = `${preferences.language}${preferences.theme === 'light' ? 'Light' : 'Dark'}` as const;
  const asset = media.variants[key] ?? media.default;

  if (!hydrated) {
    return (
      <span
        className="tutorialMediaPlaceholder"
        role="img"
        aria-label={media.alt[preferences.language]}
        style={{ aspectRatio: `${asset.width} / ${asset.height}` }}
      />
    );
  }

  return (
    <Image
      src={asset.url}
      alt={media.alt[preferences.language]}
      width={asset.width}
      height={asset.height}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      decoding="async"
      unoptimized
    />
  );
}
