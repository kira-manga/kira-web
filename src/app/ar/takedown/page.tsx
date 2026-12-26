import { ContentDocument } from '@/components/documents/content-document';
import { takedownPageContent } from '@/content/pages/takedown';
import { createDocumentMetadata } from '@/content/pages/types';

export const metadata = createDocumentMetadata(takedownPageContent.metadata, 'ar');

export default function ArabicTakedownPage() {
  return <ContentDocument content={takedownPageContent} locale="ar" />;
}
