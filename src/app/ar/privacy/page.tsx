import { ContentDocument } from '@/components/documents/content-document';
import { privacyPageContent } from '@/content/pages/privacy';
import { createDocumentMetadata } from '@/content/pages/types';

export const metadata = createDocumentMetadata(privacyPageContent.metadata, 'ar');

export default function ArabicPrivacyPage() {
  return <ContentDocument content={privacyPageContent} locale="ar" />;
}
