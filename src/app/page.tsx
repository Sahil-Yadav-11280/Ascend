import { redirect } from 'next/navigation';
import HeroCard from '@/components/HeroCard';
import LogForm from '@/components/LogForm';
import MiniLeaderboard from '@/components/MiniLeaderboard';
import UsernamePrompt from '@/components/UsernamePrompt';
import { getLoggableDates } from '@/lib/game';
import { createClient } from '@/lib/supabase/server';
import { toPlayerStats, type Profile } from '@/lib/types';



export default async function DashboardPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { today, yesterday, yesterdayOpen } = getLoggableDates();

  const [profileRes, topRes, recentRes] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase.from('player_stats').select('*').order('total_exp', { ascending: false }).order('username').limit(5),
    supabase.from('daily_logs').select('log_date').eq('user_id', user.id).in('log_date', [today, yesterday]),
  ]);

  const profile = profileRes.data as Profile | null;
  if (!profile) {
    return (
      <div className="panel mx-auto max-w-md p-6 text-center">
        <h1 className="font-display text-xl font-semibold">Profile not found</h1>
        <p className="mt-2 text-sm text-zinc-400">Your account has no player profile yet. Run supabase/schema.sql, then sign up again.</p>
      </div>
    );
  }

  const top = (topRes.data ?? []).map((r) => toPlayerStats(r as Record<string, unknown>));
  const loggedDates = (recentRes.data ?? []).map((r) => String(r.log_date));

  return (
    <div className="space-y-5">
      {profile.username.startsWith('player_') && <UsernamePrompt userId={user.id} />}
      <HeroCard profile={profile} isSelf />
      <div className="grid gap-5 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <LogForm
            totalExp={profile.total_exp}
            currentStreak={profile.current_streak}
            streakShields={profile.streak_shields}
            lastLogDate={profile.last_log_date}
            today={today}
            yesterday={yesterday}
            yesterdayOpen={yesterdayOpen}
            loggedDates={loggedDates}
          />
        </div>
        <div className="lg:col-span-2">
          <MiniLeaderboard players={top} currentUserId={user.id} />
        </div>
      </div>
    </div>
  );
}
