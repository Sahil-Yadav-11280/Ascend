import type { DailyLog, SystemEvent, TimelinePoint } from './types';

/**
 * Replays logs and system events in the order they happened, applying the same
 * floor-at-zero rule as the database, and keeps the last state of each day.
 */
export function buildTimeline(logs: DailyLog[], events: SystemEvent[]): TimelinePoint[] {
  type Entry = { at: string; order: number; date: string; delta: number; streak: number | null; breaks: boolean };
  const entries: Entry[] = [
    ...events.map((e) => ({ at: e.created_at, order: 0, date: e.event_date, delta: e.exp_delta, streak: null, breaks: e.kind === 'streak_broken' })),
    ...logs.map((l) => ({ at: l.created_at, order: 1, date: l.log_date, delta: l.exp_delta, streak: l.streak_after, breaks: false })),
  ].sort((a, b) => (a.at === b.at ? a.order - b.order : a.at < b.at ? -1 : 1));

  let exp = 0;
  let streak = 0;
  const byDate = new Map<string, TimelinePoint>();
  for (const e of entries) {
    exp = Math.max(0, exp + e.delta);
    if (e.streak !== null) streak = e.streak;
    else if (e.breaks) streak = 0;
    byDate.set(e.date, { ts: Date.parse(`${e.date}T00:00:00Z`), date: e.date, exp, streak });
  }
  return Array.from(byDate.values()).sort((a, b) => a.ts - b.ts);
}
