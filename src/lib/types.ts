export interface Profile {
  id: string;
  username: string;
  avatar_seed: string;
  total_exp: number;
  current_streak: number;
  longest_streak: number;
  streak_shields: number;
  last_log_date: string | null;
  created_at: string;
}

export interface DailyLog {
  id: string;
  user_id: string;
  log_date: string;
  study_minutes: number;
  entertainment_minutes: number;
  exp_delta: number;
  streak_after: number;
  note: string | null;
  created_at: string;
}

export interface SystemEvent {
  id: string;
  user_id: string;
  event_date: string;
  kind: 'shield_used' | 'streak_broken';
  exp_delta: number;
  message: string;
  created_at: string;
}

export interface PlayerStats {
  id: string;
  username: string;
  avatar_seed: string;
  total_exp: number;
  current_streak: number;
  longest_streak: number;
  streak_shields: number;
  last_log_date: string | null;
  total_study_minutes: number;
  total_entertainment_minutes: number;
  days_logged: number;
  avg_study_minutes: number;
  avg_entertainment_minutes: number;
  study_minutes_7d: number;
}

export interface TimelinePoint {
  ts: number;
  date: string;
  exp: number;
  streak: number;
}

export interface LogSubmitResult {
  exp_delta: number;
  total_exp: number;
  current_streak: number;
  longest_streak: number;
  streak_shields: number;
  qualified: boolean;
  multiplier: number;
  shield_used: boolean;
  shield_earned: boolean;
  streak_broken: boolean;
}

/** Coerces numeric columns that a driver may return as strings. */
export function toPlayerStats(row: Record<string, unknown>): PlayerStats {
  const n = (k: string) => Number(row[k] ?? 0);
  return {
    id: String(row.id),
    username: String(row.username),
    avatar_seed: String(row.avatar_seed),
    total_exp: n('total_exp'),
    current_streak: n('current_streak'),
    longest_streak: n('longest_streak'),
    streak_shields: n('streak_shields'),
    last_log_date: (row.last_log_date as string | null) ?? null,
    total_study_minutes: n('total_study_minutes'),
    total_entertainment_minutes: n('total_entertainment_minutes'),
    days_logged: n('days_logged'),
    avg_study_minutes: n('avg_study_minutes'),
    avg_entertainment_minutes: n('avg_entertainment_minutes'),
    study_minutes_7d: n('study_minutes_7d'),
  };
}

export function toDailyLog(row: Record<string, unknown>): DailyLog {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    log_date: String(row.log_date),
    study_minutes: Number(row.study_minutes),
    entertainment_minutes: Number(row.entertainment_minutes),
    exp_delta: Number(row.exp_delta),
    streak_after: Number(row.streak_after),
    note: (row.note as string | null) ?? null,
    created_at: String(row.created_at),
  };
}