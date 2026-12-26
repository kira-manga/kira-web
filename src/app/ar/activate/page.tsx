import { ContentDocument } from '@/components/documents/content-document';
import { activatePageContent } from '@/content/pages/activate';
import { createDocumentMetadata } from '@/content/pages/types';

export const metadata = createDocumentMetadata(activatePageContent.metadata, 'ar');

export default function ArabicActivatePage() {
  return <ContentDocument content={activatePageContent} locale="ar" />;
}
