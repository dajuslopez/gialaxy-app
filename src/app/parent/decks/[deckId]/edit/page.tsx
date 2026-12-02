'use client';

import React, { use } from 'react';
import { AuthGate } from '@/components/auth/AuthGate';
import { ManualDeckEditor } from '@/components/parent/ManualDeckEditor';

interface PageProps {
  params: Promise<{ deckId: string }>;
}

export default function EditDeckPage({ params }: PageProps) {
  const { deckId } = use(params);
  return (
    <AuthGate>
      <ManualDeckEditor deckId={deckId} />
    </AuthGate>
  );
}
