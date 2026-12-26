import { buildTutorialsHubMetadata, TutorialsHubView } from '@/components/tutorials/tutorials-hub-view';

export const metadata = buildTutorialsHubMetadata('en');

export default function TutorialsPage() {
  return <TutorialsHubView locale="en" />;
}
