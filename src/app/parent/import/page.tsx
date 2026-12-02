'use client';

import React from 'react';
import { AuthGate } from '@/components/auth/AuthGate';
import { ImportWizard } from '@/components/parent/ImportWizard';

export default function ParentImportPage() {
  return (
    <AuthGate>
      <ImportWizard />
    </AuthGate>
  );
}
