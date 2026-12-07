import { NextResponse, type NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

// Runs daily at 00:05 UTC (05:35 AM IST), configured in vercel.json.
// Vercel sends "Authorization: Bearer <CRON_SECRET>" when the CRON_SECRET env var is set.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin.rpc('run_daily_reset');
  if (error) {
    console.error('run_daily_reset failed', error);
    return NextResponse.json({ error: 'Daily reset failed.' }, { status: 500 });
  }
  return NextResponse.json({ ok: true, ...(data as object) });
}
