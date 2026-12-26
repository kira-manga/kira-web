import type { Metadata } from 'next';

import { buildTutorialDetailMetadata, TutorialDetailView } from '@/components/tutorials/tutorial-detail-view';

interface ArabicTutorialPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: ArabicTutorialPageProps): Promise<Metadata> {
  const { slug } = await params;
  return buildTutorialDetailMetadata(slug, 'ar');
}

export default async function ArabicTutorialPage({ params }: ArabicTutorialPageProps) {
  const { slug } = await params;
  return <TutorialDetailView slug={slug} locale="ar" />;
}
