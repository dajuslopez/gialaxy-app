import { NextResponse } from 'next/server';
import { logStructured } from '@/lib/logger';

export async function GET() {
  const start = Date.now();
  const region = process.env.GIALAXY_REGION || 'asia-southeast1';
  const mocksEnabled = process.env.GIALAXY_USE_MOCKS === 'true';

  logStructured({
    severity: 'INFO',
    route: '/api/health',
    status: 200,
    durationMs: Date.now() - start,
  });

  return NextResponse.json(
    {
      status: 'ok',
      region,
      mocksEnabled,
    },
    { status: 200 },
  );
}
