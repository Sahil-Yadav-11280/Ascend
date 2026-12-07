import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getLoggableDates, isValidISODate } from '@/lib/game';

export const dynamic = 'force-dynamic';

function parseHours(value: unknown): number | null {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > 24) return null;
  return Math.round(n * 100) / 100;
}

export async function POST(request: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in to log your day.' }, { status: 401 });

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  const logDate = typeof body.log_date === 'string' ? body.log_date : '';
  const study = parseHours(body.study_hours);
  const ent = parseHours(body.entertainment_hours);
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 280) : '';

  if (!isValidISODate(logDate)) {
    return NextResponse.json({ error: 'Pick a valid date.' }, { status: 400 });
  }
  if (study === null || ent === null) {
    return NextResponse.json({ error: 'Study and entertainment hours must be between 0 and 24.' }, { status: 400 });
  }

  const { today, yesterday, yesterdayOpen } = getLoggableDates();
  if (!(logDate === today || (logDate === yesterday && yesterdayOpen))) {
    return NextResponse.json(
      { error: 'You can log today, or yesterday until 5:30 AM IST.' },
      { status: 400 },
    );
  }

  const admin = createAdminClient();
  const { data, error } = await admin.rpc('apply_daily_log', {
    p_user_id: user.id,
    p_log_date: logDate,
    p_study: study,
    p_ent: ent,
    p_note: note === '' ? null : note,
  });

  if (error) {
    const msg = error.message ?? '';
    if (msg.includes('DUPLICATE_LOG') || error.code === '23505') {
      return NextResponse.json({ error: 'You already logged that day.' }, { status: 409 });
    }
    if (msg.includes('OUT_OF_ORDER')) {
      return NextResponse.json({ error: 'You already logged a later day, so earlier days are locked.' }, { status: 409 });
    }
    if (msg.includes('DATE_NOT_ALLOWED')) {
      return NextResponse.json({ error: 'That day is closed. You can log today, or yesterday until 5:30 AM IST.' }, { status: 400 });
    }
    if (msg.includes('INVALID_HOURS')) {
      return NextResponse.json({ error: 'Hours must be between 0 and 24.' }, { status: 400 });
    }
    console.error('apply_daily_log failed', error);
    return NextResponse.json({ error: 'Could not save your log. Try again.' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, result: data });
}
