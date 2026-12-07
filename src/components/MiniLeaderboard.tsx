import Link from 'next/link';
import Avatar from './Avatar';
import RankBadge from './RankBadge';
import { fmtInt, levelFromExp } from '@/lib/game';
import { createClient } from '@/lib/supabase/server';
import type { PlayerStats } from '@/lib/types';

const MEDAL = ['text-yellow-300', 'text-slate-300', 'text-amber-600'];

export default async function MiniLeaderboard({ players, currentUserId }: { players: PlayerStats[]; currentUserId: string }) {
  const supabase = createClient();
  const { data: extras } =
    players.length > 0
      ? await supabase
          .from('profiles')
          .select('id, display_name, avatar_url')
          .in(
            'id',
            players.map((p) => p.id),
          )
      : { data: [] };

  const extraMap = new Map(
    (extras ?? []).map((row) => [
      String(row.id),
      {
        display_name: row.display_name ? String(row.display_name) : null,
        avatar_url: row.avatar_url ? String(row.avatar_url) : null,
      },
    ]),
  );

  return (
    <section className="panel p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-lg font-semibold">Top players</h2>
        <Link href="/leaderboard" className="text-sm text-indigo-300 hover:text-indigo-200">
          Open the Arena
        </Link>
      </div>
      {players.length === 0 ? (
        <p className="text-sm text-zinc-500">No players yet. Log your first day to claim the top spot.</p>
      ) : (
        <ol className="space-y-1.5">
          {players.map((p, i) => {
            const extra = extraMap.get(p.id);
            const displayName = extra?.display_name || p.username;
            return (
              <li key={p.id}>
                <Link
                  href={`/player/${p.username}`}
                  className={`flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors hover:bg-white/5 ${p.id === currentUserId ? 'bg-indigo-500/10 ring-1 ring-indigo-400/20' : ''}`}
                >
                  <span className={`w-5 text-center font-display text-sm font-semibold ${MEDAL[i] ?? 'text-zinc-500'}`}>{i + 1}</span>
                  <Avatar seed={p.avatar_seed} name={displayName} size={34} avatarUrl={extra?.avatar_url} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{displayName}</p>
                    <RankBadge level={levelFromExp(p.total_exp)} className="mt-0.5 !px-2 !py-0 !text-[11px]" />
                  </div>
                  <span className="text-sm tabular-nums text-zinc-300">{fmtInt(p.total_exp)} XP</span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}