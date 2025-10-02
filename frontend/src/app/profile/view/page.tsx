"use client";
// This page is deprecated. Redirect to Clerk's profile or settings page.
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function ProfileViewPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/settings');
  }, [router]);
  return null;
} 