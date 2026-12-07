import { BookOpen, Flame, ShieldCheck, TrendingDown } from 'lucide-react';
import { fmtHours, fmtSigned, formatDateLabel } from '@/lib/game';
import type { DailyLog, SystemEvent } from '@/lib/types';

type Item =
  | { type: 'log'; at: string; log: DailyLog }
  | { type: 'event'; at: string; event: SystemEvent };

export default function ActivityFeed({ logs, events, limit = 15 }: { logs: DailyLog[]; events: SystemEvent[]; limit?: number }) {
  const items: Item[] = [
    ...logs.map((log) => ({ type: 'log' as const, at: log.created_at, log })),
    ...events.map((event) => ({ type: 'event' as const, at: event.created_at, event })),
  ]
    .sort((a, b) => (a.at === b.at ? (a.type === 'log' ? -1 : 1) : a.at < b.at ? 1 : -1))
    .slice(0, limit);

  if (items.length === 0) {
    return <p className="text-sm text-zinc-500">No activity yet. Logged days and streak events will show up here.</p>;
  }

  return (
    <ul className="divide-y divide-white/5">
      {items.map((item) =>
        item.type === 'log' ? (
          <li key={`l-${item.log.id}`} className="flex gap-3 py-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-300">
              <BookOpen size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm">
                <span className="font-medium">{fmtHours(item.log.study_hours)}h study</span>
                <span className="text-zinc-400"> and {fmtHours(item.log.entertainment_hours)}h on the phone</span>
              </p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-zinc-500">
                <span>{formatDateLabel(item.log.log_date)}</span>
                <span className="inline-flex items-center gap-1">
                  <Flame size={12} className={item.log.streak_after > 0 ? 'text-orange-400' : 'text-zinc-600'} />
                  Streak {item.log.streak_after}
                </span>
              </p>
              {item.log.note && <p className="mt-1 text-sm italic text-zinc-400">&ldquo;{item.log.note}&rdquo;</p>}
            </div>
            <span className={`shrink-0 self-start rounded-lg px-2 py-1 text-sm font-medium tabular-nums ${item.log.exp_delta >= 0 ? 'bg-emerald-500/10 text-emerald-300' : 'bg-rose-500/10 text-rose-300'}`}>
              {fmtSigned(item.log.exp_delta)} EXP
            </span>
          </li>
        ) : (
          <li key={`e-${item.event.id}`} className="flex gap-3 py-3">
            <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${item.event.kind === 'shield_used' ? 'bg-cyan-400/10 text-cyan-300' : 'bg-rose-500/10 text-rose-300'}`}>
              {item.event.kind === 'shield_used' ? <ShieldCheck size={16} /> : <TrendingDown size={16} />}
            </span>
            <p className="min-w-0 flex-1 self-center text-sm text-zinc-300">{item.event.message}</p>
            {item.event.exp_delta !== 0 && (
              <span className="shrink-0 self-start rounded-lg bg-rose-500/10 px-2 py-1 text-sm font-medium tabular-nums text-rose-300">{fmtSigned(item.event.exp_delta)} EXP</span>
            )}
          </li>
        ),
      )}
    </ul>
  );
}
