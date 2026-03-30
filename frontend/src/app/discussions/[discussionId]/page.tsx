'use client';

import dynamic from 'next/dynamic';
import { PageRouteLoading } from '@/components/layout/page-route-loading';

const DiscussionDetailClient = dynamic(
  () => import('./discussion-detail-client'),
  {
    loading: () => <PageRouteLoading title="Discussion" />,
    ssr: false,
  },
);

export default function DiscussionDetailPage() {
  return <DiscussionDetailClient />;
}
