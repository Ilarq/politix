'use client';

import dynamic from 'next/dynamic';
import { PageRouteLoading } from '@/components/layout/page-route-loading';

const DiscussionsListClient = dynamic(
  () => import('./discussions-list-client'),
  {
    loading: () => <PageRouteLoading title="Discussions" />,
    ssr: false,
  },
);

export default function DiscussionsPage() {
  return <DiscussionsListClient />;
}
