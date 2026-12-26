import { buildTutorialsHubMetadata, TutorialsHubView } from '@/components/tutorials/tutorials-hub-view';

export const metadata = buildTutorialsHubMetadata('ar');

export default function ArabicTutorialsPage() {
  return <TutorialsHubView locale="ar" />;
}
