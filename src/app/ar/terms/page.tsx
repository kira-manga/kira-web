import { ContentDocument } from '@/components/documents/content-document';
import { termsPageContent } from '@/content/pages/terms';
import { createDocumentMetadata } from '@/content/pages/types';

export const metadata = createDocumentMetadata(termsPageContent.metadata, 'ar');

export default function ArabicTermsPage() {
  return <ContentDocument content={termsPageContent} locale="ar" />;
}
