// Shared game rules. Used by the live preview in the browser and for display on the server.
// The authoritative implementation lives in supabase/schema.sql (apply_daily_log) and must stay in sync.

export const GAME = {
  EXP_PER_STUDY_HOUR: 100,
  MIN_STREAK_MINUTES: 120,
  STREAK_BONUS_PER_DAY: 0.05,
  STREAK_BONUS_CAP: 0.5,
  ENT_GRACE_MINUTES: 120,
  ENT_PENALTY_PER_HOUR: 50,
  STREAK_BREAK_PENALTY: 150,
  MAX_SHIELDS: 2,
  SHIELD_EVERY_DAYS: 7,
  LEVEL_BASE: 5,
} as const;

// ---------- Levels ----------
export function levelFromExp(totalExp: number): number {
  return Math.floor(Math.sqrt(Math.max(0, totalExp) / GAME.LEVEL_BASE)) + 1;
}

export function expForLevel(level: number): number {
  return GAME.LEVEL_BASE * (level - 1) ** 2;
}

export function getLevelProgress(totalExp: number) {
  const level = levelFromExp(totalExp);
  const floor = expForLevel(level);
  const next = expForLevel(level + 1);
  const span = next - floor;
  const pct = Math.min(100, Math.max(0, ((totalExp - floor) / span) * 100));
  return { level, floor, next, span, pct, remaining: Math.max(0, next - totalExp) };
}

// ---------- Ranks ----------
export type RankKey = 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond' | 'grandmaster';

export interface RankTier {
  key: RankKey;
  title: string;
  minLevel: number;
  text: string;
  bg: string;
  border: string;
  glow: string;
  bar: string;
}

export const RANK_TIERS: RankTier[] = [
  { key: 'bronze', title: 'Bronze Novice', minLevel: 1, text: 'text-amber-500', bg: 'bg-amber-500/10', border: 'border-amber-500/40', glow: 'shadow-[0_0_24px_rgba(245,158,11,0.28)]', bar: 'from-amber-700 to-amber-400' },
  { key: 'silver', title: 'Silver Apprentice', minLevel: 20, text: 'text-slate-200', bg: 'bg-slate-300/10', border: 'border-slate-300/40', glow: 'shadow-[0_0_24px_rgba(203,213,225,0.25)]', bar: 'from-slate-500 to-slate-200' },
  { key: 'gold', title: 'Gold Tactician', minLevel: 55, text: 'text-yellow-300', bg: 'bg-yellow-300/10', border: 'border-yellow-300/40', glow: 'shadow-[0_0_28px_rgba(253,224,71,0.3)]', bar: 'from-yellow-600 to-yellow-300' },
  { key: 'platinum', title: 'Platinum Vanguard', minLevel: 90, text: 'text-cyan-300', bg: 'bg-cyan-300/10', border: 'border-cyan-300/40', glow: 'shadow-[0_0_28px_rgba(103,232,249,0.3)]', bar: 'from-cyan-600 to-cyan-300' },
  { key: 'diamond', title: 'Diamond Sovereign', minLevel: 150, text: 'text-violet-300', bg: 'bg-violet-400/10', border: 'border-violet-400/40', glow: 'shadow-[0_0_30px_rgba(167,139,250,0.35)]', bar: 'from-indigo-500 to-violet-300' },
  { key: 'grandmaster', title: 'Grandmaster', minLevel: 200, text: 'text-fuchsia-300', bg: 'bg-fuchsia-400/10', border: 'border-fuchsia-400/50', glow: 'shadow-[0_0_34px_rgba(232,121,249,0.4)]', bar: 'from-rose-500 via-fuchsia-500 to-amber-300' },
];

export function getRank(level: number): RankTier {
  let rank = RANK_TIERS[0];
  for (const tier of RANK_TIERS) {
    if (level >= tier.minLevel) rank = tier;
  }
  return rank;
}

// ---------- Live EXP preview ----------
export interface OutcomeInput {
  studyMinutes: number;
  entertainmentMinutes: number;
  currentStreak: number;
  streakShields: number;
  totalExp: number;
}

export interface Outcome {
  qualified: boolean;
  baseExp: number;
  multiplier: number;
  bonusExp: number;
  studyExp: number;
  entertainmentPenalty: number;
  breakPenalty: number;
  shieldUsed: boolean;
  shieldEarned: boolean;
  streakBroken: boolean;
  newStreak: number;
  newShields: number;
  expDelta: number;
  newTotalExp: number;
  newLevel: number;
}

function roundHalfAwayFromZero(n: number): number {
  const v = Number(n.toFixed(6));
  return Math.sign(v) * Math.round(Math.abs(v));
}

export function calculateLogOutcome(input: OutcomeInput): Outcome {
  const study = Math.max(0, Math.round(input.studyMinutes));
  const ent = Math.max(0, Math.round(input.entertainmentMinutes));
  const baseExp = (study * GAME.EXP_PER_STUDY_HOUR) / 60;

  const qualified = study >= GAME.MIN_STREAK_MINUTES;
  let newStreak = input.currentStreak;
  let newShields = input.streakShields;
  let multiplier = 1;
  let shieldUsed = false;
  let shieldEarned = false;
  let streakBroken = false;
  let breakPenalty = 0;

  if (qualified) {
    newStreak = input.currentStreak + 1;
    multiplier = 1 + Math.min(newStreak * GAME.STREAK_BONUS_PER_DAY, GAME.STREAK_BONUS_CAP);
    if (newStreak % GAME.SHIELD_EVERY_DAYS === 0 && newShields < GAME.MAX_SHIELDS) {
      newShields += 1;
      shieldEarned = true;
    }
  } else if (newShields > 0) {
    newShields -= 1;
    shieldUsed = true;
  } else {
    newStreak = 0;
    breakPenalty = GAME.STREAK_BREAK_PENALTY;
    streakBroken = true;
  }

  const studyExp = baseExp * multiplier;
  const entertainmentPenalty = Math.max(
    0,
    ((ent - GAME.ENT_GRACE_MINUTES) * GAME.ENT_PENALTY_PER_HOUR) / 60
  );
  const expDelta = roundHalfAwayFromZero(studyExp - entertainmentPenalty - breakPenalty);
  const newTotalExp = Math.max(0, input.totalExp + expDelta);

  return {
    qualified,
    baseExp,
    multiplier,
    bonusExp: studyExp - baseExp,
    studyExp,
    entertainmentPenalty,
    breakPenalty,
    shieldUsed,
    shieldEarned,
    streakBroken,
    newStreak,
    newShields,
    expDelta,
    newTotalExp,
    newLevel: levelFromExp(newTotalExp),
  };
}

// ---------- Game-day dates ----------
// A game day is an IST calendar date. It closes at 05:30 IST (00:00 UTC).
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export function toISODate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function getGameToday(now: Date = new Date()): string {
  return toISODate(new Date(now.getTime() + IST_OFFSET_MS));
}

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return toISODate(d);
}

export function isValidISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && toISODate(d) === value;
}

/** Today is always loggable. Yesterday is loggable only between 00:00 and 05:30 IST. */
export function getLoggableDates(now: Date = new Date()) {
  const today = getGameToday(now);
  return {
    today,
    yesterday: addDays(today, -1),
    yesterdayOpen: today > toISODate(now),
  };
}

export function formatDateLabel(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

// ---------- Formatting ----------
export const fmtInt = (n: number) => Math.round(n).toLocaleString('en-US');
export const fmtMinutes = (n: number) => `${Math.round(n).toLocaleString('en-US')}m`;
export const fmtHours = (n: number) => (Math.round(n * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
export const fmtSigned = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${fmtInt(Math.abs(n))}`;