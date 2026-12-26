import { buildHomeMetadata, HomeView } from '@/components/home/home-view';

export const metadata = buildHomeMetadata('ar');

export default function ArabicHomePage() {
  return <HomeView locale="ar" />;
}
