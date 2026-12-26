import { buildHomeMetadata, HomeView } from '@/components/home/home-view';

export const metadata = buildHomeMetadata('en');

export default function HomePage() {
  return <HomeView locale="en" />;
}
