'use client';

import React from 'react';
import { DebateArgumentsPreview } from '@/components/debate/debate-arguments-preview';

export default function DebatePage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 pb-12 pt-6">
        <DebateArgumentsPreview />
      </div>
    </div>
  );
}
