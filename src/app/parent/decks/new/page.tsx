'use client';

import React from 'react';
import { AuthGate } from '@/components/auth/AuthGate';
import { ManualDeckEditor } from '@/components/parent/ManualDeckEditor';

export default function NewDeckPage() {
  return (
    <AuthGate>
      <ManualDeckEditor />
    </AuthGate>
  );
}
