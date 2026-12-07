import { NextResponse } from 'next/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';

export async function POST() {
  try {
    const supabase = createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: 'Server missing Supabase service role configuration' },
        { status: 500 }
      );
    }

    const adminSupabase = createAdminClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // 1. Clean up uploaded avatar files in storage (best-effort)
    try {
      const { data: files } = await adminSupabase.storage
        .from('avatars')
        .list(user.id);

      if (files && files.length > 0) {
        const paths = files.map((f) => `${user.id}/${f.name}`);
        await adminSupabase.storage.from('avatars').remove(paths);
      }
    } catch {
      // Ignore storage cleanup errors if folder is empty
    }

    // 2. Delete profile row (cascades to daily_logs, system_events, and privacy_change_requests)
    const { error: profileDelError } = await adminSupabase
      .from('profiles')
      .delete()
      .eq('id', user.id);

    if (profileDelError) {
      return NextResponse.json(
        { error: profileDelError.message },
        { status: 500 }
      );
    }

    // 3. Delete user from Supabase Auth
    const { error: userDelError } = await adminSupabase.auth.admin.deleteUser(
      user.id
    );

    if (userDelError) {
      return NextResponse.json(
        { error: userDelError.message },
        { status: 500 }
      );
    }

    // 4. Clear current session cookies
    await supabase.auth.signOut();

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Failed to delete account';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}