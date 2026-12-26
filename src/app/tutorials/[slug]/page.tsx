import type { Metadata } from 'next';

import { buildTutorialDetailMetadata, TutorialDetailView } from '@/components/tutorials/tutorial-detail-view';

interface TutorialPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: TutorialPageProps): Promise<Metadata> {
  const { slug } = await params;
  return buildTutorialDetailMetadata(slug, 'en');
}

export default async function TutorialPage({ params }: TutorialPageProps) {
  const { slug } = await params;
  return <TutorialDetailView slug={slug} locale="en" />;
}
