import Link from 'next/link';
import { Flame } from 'lucide-react';
import Avatar from '@/components/Avatar';
import RankBadge from '@/components/RankBadge';
import { fmtHours, fmtInt, levelFromExp } from '@/lib/game';
import { createClient } from '@/lib/supabase/server';
import { toPlayerStats } from '@/lib/types';
import ArenaExpChart from '@/components/ArenaExpChart';

export const dynamic = 'force-dynamic';

const SORTS = {
  exp: { label: 'Total EXP', column: 'total_exp' },
  streak: { label: 'Current streak', column: 'current_streak' },
  week: { label: '7-day study hours', column: 'study_hours_7d' },
} as const;
type SortKey = keyof typeof SORTS;

const MEDAL = ['text-yellow-300', 'text-slate-300', 'text-amber-600'];

export default async function LeaderboardPage({ searchParams }: { searchParams: { sort?: string } }) {
  const sort: SortKey = searchParams.sort && searchParams.sort in SORTS ? (searchParams.sort as SortKey) : 'exp';
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const minDate = thirtyDaysAgo.toLocaleDateString('en-CA');

  const [{ data }, { data: recentLogs }, { data: profileExtras }] = await Promise.all([
    supabase
      .from('player_stats')
      .select('*')
      .order(SORTS[sort].column, { ascending: false })
      .order('total_exp', { ascending: false })
      .order('username'),
    supabase
      .from('daily_logs')
      .select('user_id, log_date, exp_delta')
      .gte('log_date', minDate)
      .order('log_date', { ascending: true }),
    supabase
      .from('profiles')
      .select('id, display_name, avatar_url'),
  ]);

  const extrasMap = new Map(
    (profileExtras ?? []).map((p) => [
      String(p.id),
      {
        display_name: p.display_name ? String(p.display_name) : null,
        avatar_url: p.avatar_url ? String(p.avatar_url) : null,
      },
    ])
  );

  const players = (data ?? []).map((r) => {
    const base = toPlayerStats(r as Record<string, unknown>);
    const extra = extrasMap.get(base.id);
    return {
      ...base,
      display_name: extra?.display_name ?? null,
      avatar_url: extra?.avatar_url ?? null,
    };
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">The Arena</h1>
          <p className="mt-1 text-sm text-zinc-400">Ranked by {SORTS[sort].label.toLowerCase()}. Tap a player to see their profile.</p>
        </div>
        <div role="group" aria-label="Sort players" className="flex gap-1 rounded-xl bg-zinc-900 p-1">
          {(Object.keys(SORTS) as SortKey[]).map((key) => (
            <Link
              key={key}
              href={key === 'exp' ? '/leaderboard' : `/leaderboard?sort=${key}`}
              aria-current={sort === key ? 'true' : undefined}
              className={`rounded-lg px-3 py-1.5 text-sm transition-colors ${sort === key ? 'bg-indigo-500/20 text-indigo-200' : 'text-zinc-400 hover:text-white'}`}
            >
              {SORTS[key].label}
            </Link>
          ))}
        </div>
      </div>

      {players.length > 0 && (
        <ArenaExpChart
          players={players.map((p) => ({ id: p.id, username: p.username }))}
          logs={(recentLogs ?? []).map((l) => ({
            user_id: String(l.user_id),
            log_date: String(l.log_date),
            exp_delta: Number(l.exp_delta) || 0,
          }))}
          currentUserId={user?.id}
        />
      )}

      {players.length === 0 ? (
        <div className="panel p-8 text-center text-sm text-zinc-500">No players yet.</div>
      ) : (
        <ol className="space-y-2.5">
          {players.map((p, i) => {
            const level = levelFromExp(p.total_exp);
            return (
              <li key={p.id}>
                <Link
                  href={`/player/${p.username}`}
                  className={`panel block p-4 transition-colors hover:bg-zinc-800/70 ${p.id === user?.id ? 'ring-1 ring-indigo-400/40' : ''}`}
                >
                  <div className="flex items-center gap-3">
                    <span className={`w-7 text-center font-display text-xl font-semibold ${MEDAL[i] ?? 'text-zinc-500'}`}>{i + 1}</span>
                    <Avatar
                      seed={p.avatar_seed}
                      name={p.display_name || p.username}
                      size={44}
                      avatarUrl={p.avatar_url}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">
                        {p.display_name || p.username}
                        {p.display_name && (
                          <span className="ml-1.5 text-xs font-normal text-zinc-400">@{p.username}</span>
                        )}
                        {p.id === user?.id && <span className="ml-2 text-xs font-normal text-zinc-500">you</span>}
                      </p>
                      <RankBadge level={level} className="mt-1" />
                    </div>
                    <div className="hidden text-right sm:block">
                      <p className="font-display text-lg font-semibold tabular-nums">{fmtInt(p.total_exp)}</p>
                      <p className="text-xs text-zinc-500">Total EXP</p>
                    </div>
                  </div>
                  <dl className="mt-3 grid grid-cols-4 gap-2 border-t border-white/5 pt-3 text-center sm:grid-cols-5">
                    <Cell label="Level" value={String(level)} />
                    <Cell label="EXP" value={fmtInt(p.total_exp)} className="sm:hidden" />
                    <Cell
                      label="Streak"
                      value={`${p.current_streak}`}
                      icon={<Flame size={14} className={p.current_streak > 0 ? 'text-orange-400' : 'text-zinc-600'} fill={p.current_streak > 0 ? 'currentColor' : 'none'} />}
                    />
                    <Cell label="Avg study/day" value={`${fmtHours(p.avg_study_hours)}h`} />
                    <Cell label="Last 7 days" value={`${fmtHours(p.study_hours_7d)}h`} />
                  </dl>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

function Cell({ label, value, icon, className = '' }: { label: string; value: string; icon?: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <dd className="flex items-center justify-center gap-1 text-sm font-medium tabular-nums">
        {icon}
        {value}
      </dd>
      <dt className="text-xs text-zinc-500">{label}</dt>
    </div>
  );
}