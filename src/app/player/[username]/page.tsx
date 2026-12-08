import { notFound } from 'next/navigation';
import { BookOpen, Flame, Smartphone, Zap } from 'lucide-react';
import ActivityFeed from '@/components/ActivityFeed';
import HeroCard from '@/components/HeroCard';
import PlayerCharts from '@/components/PlayerCharts';
import StatCard from '@/components/StatCard';
import { fmtInt, fmtMinutes, getGameToday } from '@/lib/game';
import { createClient } from '@/lib/supabase/server';
import { buildTimeline } from '@/lib/timeline';
import { toDailyLog, toPlayerStats, type Profile, type SystemEvent } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function PlayerPage({ params }: { params: { username: string } }) {
  let username = params.username;
  try {
    username = decodeURIComponent(username);
  } catch {
    notFound();
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profileRow } = await supabase.from('profiles').select('*').eq('username', username).maybeSingle();
  if (!profileRow) notFound();
  const profile = profileRow as Profile;
  const isSelf = user?.id === profile.id;

  const [statsRes, logsRes, eventsRes] = await Promise.all([
    supabase.from('player_stats').select('*').eq('id', profile.id).maybeSingle(),
    supabase.from('daily_logs').select('*').eq('user_id', profile.id).order('log_date', { ascending: true }),
    supabase.from('system_events').select('*').eq('user_id', profile.id).order('created_at', { ascending: true }),
  ]);

  const stats = statsRes.data ? toPlayerStats(statsRes.data as Record<string, unknown>) : null;
  const logs = (logsRes.data ?? []).map((r) => toDailyLog(r as Record<string, unknown>));
  const events = (eventsRes.data ?? []) as SystemEvent[];
  const timeline = buildTimeline(logs, events);
  const chartLogs = logs.map((l) => ({
    date: l.log_date,
    study: l.study_minutes,
    ent: l.entertainment_minutes,
    delta: l.exp_delta,
  }));

  return (
    <div className="space-y-5">
      <HeroCard profile={profile} isSelf={isSelf} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={BookOpen} label="Total study time" value={fmtMinutes(stats?.total_study_minutes ?? 0)} hint={`${stats?.days_logged ?? 0} days logged`} />
        <StatCard icon={Zap} label="Total EXP" value={fmtInt(profile.total_exp)} />
        <StatCard icon={Flame} label="Longest streak" value={`${profile.longest_streak} ${profile.longest_streak === 1 ? 'day' : 'days'}`} />
        <StatCard icon={Smartphone} label="Avg daily entertainment" value={fmtMinutes(stats?.avg_entertainment_minutes ?? 0)} hint="Under 120m costs nothing" />
      </div>

      <PlayerCharts today={getGameToday()} logs={chartLogs} timeline={timeline} />

      <section className="panel p-5">
        <h2 className="font-display text-lg font-semibold">Recent activity</h2>
        <div className="mt-2">
          <ActivityFeed logs={logs} events={events} />
        </div>
      </section>
    </div>
  );
}