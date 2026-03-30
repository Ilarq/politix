'use client';

import dynamic from 'next/dynamic';
import { PageRouteLoading } from '@/components/layout/page-route-loading';

const HomeClient = dynamic(() => import('./home-client'), {
  loading: () => <PageRouteLoading title="Home" />,
  ssr: false,
});

export default function Home() {
  return <HomeClient />;
}
