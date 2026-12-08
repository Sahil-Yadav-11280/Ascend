'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Target,
  Clock,
  Gamepad2,
  Flame,
  Trophy,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

interface RivalOption {
  id: string;
  username: string;
  total_exp: number;
}

interface GoalPlannerProps {
  initialExp?: number;
  initialStreak?: number;
  rivals?: RivalOption[];
}

const RANKS = [
  { name: 'Bronze Novice', minLevel: 1 },
  { name: 'Silver Apprentice', minLevel: 20 },
  { name: 'Gold Tactician', minLevel: 55 },
  { name: 'Platinum Vanguard', minLevel: 90 },
  { name: 'Diamond Sovereign', minLevel: 140 },
  { name: 'Grandmaster', minLevel: 200 },
] as const;

function expForLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return 5 * Math.pow(safeLevel - 1, 2);
}

function levelFromExp(exp: number): number {
  return Math.floor(Math.sqrt(Math.max(0, exp) / 5)) + 1;
}

function rankForLevel(level: number): string {
  for (let i = RANKS.length - 1; i >= 0; i--) {
    if (level >= RANKS[i].minLevel) return RANKS[i].name;
  }
  return RANKS[0].name;
}

export default function GoalPlanner({
  initialExp,
  initialStreak,
  rivals: initialRivals,
}: GoalPlannerProps) {
  const [currentExp, setCurrentExp] = useState<number>(initialExp ?? 0);
  const [currentStreak, setCurrentStreak] = useState<number>(initialStreak ?? 0);
  const [rivals, setRivals] = useState<RivalOption[]>(initialRivals ?? []);

  // Planner inputs
  const [mode, setMode] = useState<'study_needed' | 'ent_budget'>('study_needed');
  const [targetType, setTargetType] = useState<'rank' | 'level' | 'exp' | 'rival'>('level');
  const [targetRankLevel, setTargetRankLevel] = useState<number>(4); // Silver Apprentice
  const [targetLevel, setTargetLevel] = useState<number>(5);
  const [targetExpInput, setTargetExpInput] = useState<number>(2500);
  const [selectedRivalId, setSelectedRivalId] = useState<string>('');
  const [days, setDays] = useState<number>(7);

  // Mode 1 slider: planned daily entertainment
  const [plannedEntHours, setPlannedEntHours] = useState<number>(2.0);
  // Mode 2 slider: planned daily study
  const [plannedStudyHours, setPlannedStudyHours] = useState<number>(3.5);

  // Auto-load user stats & leaderboard rivals if props weren't passed
  useEffect(() => {
    if (initialExp !== undefined && initialStreak !== undefined && initialRivals) return;

    const loadStats = async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const [{ data: myProfile }, { data: allPlayers }] = await Promise.all([
        supabase
          .from('profiles')
          .select('total_exp, current_streak')
          .eq('id', user.id)
          .single(),
        supabase
          .from('profiles')
          .select('id, username, total_exp')
          .neq('id', user.id)
          .order('total_exp', { ascending: false }),
      ]);

      if (myProfile) {
        const exp = Number(myProfile.total_exp) || 0;
        const streak = Number(myProfile.current_streak) || 0;
        const curLvl = levelFromExp(exp);

        setCurrentExp(exp);
        setCurrentStreak(streak);
        setTargetLevel(curLvl + 1);
        setTargetExpInput(expForLevel(curLvl + 1));

        const nextRank = RANKS.find((r) => r.minLevel > curLvl);
        if (nextRank) setTargetRankLevel(nextRank.minLevel);
      }

      if (allPlayers && allPlayers.length > 0) {
        const formatted = allPlayers.map((p) => ({
          id: String(p.id),
          username: String(p.username),
          total_exp: Number(p.total_exp) || 0,
        }));
        setRivals(formatted);
        setSelectedRivalId(formatted[0].id);
      }
    };

    loadStats();
  }, [initialExp, initialStreak, initialRivals]);

  // Resolve target EXP based on chosen goal type
  const goalExp = useMemo(() => {
    if (targetType === 'rank') return expForLevel(targetRankLevel);
    if (targetType === 'level') return expForLevel(targetLevel);
    if (targetType === 'rival') {
      const rival = rivals.find((r) => r.id === selectedRivalId);
      return rival ? rival.total_exp + 10 : currentExp + 500;
    }
    return Math.max(0, targetExpInput);
  }, [
    targetType,
    targetRankLevel,
    targetLevel,
    targetExpInput,
    rivals,
    selectedRivalId,
    currentExp,
  ]);

  const goalLevel = levelFromExp(goalExp);
  const goalRank = rankForLevel(goalLevel);
  const expGap = Math.max(0, goalExp - currentExp);

  // Core simulation accounting for progressive daily streak multipliers
  const calculation = useMemo(() => {
    const safeDays = Math.max(1, Math.min(365, Math.floor(days) || 1));

    // Sum of daily streak multipliers if the player studies >= 2.0h every day
    let multiplierSum = 0;
    for (let d = 1; d <= safeDays; d++) {
      const streakOnDay = currentStreak + d;
      const mult = 1 + Math.min(streakOnDay * 0.05, 0.5);
      multiplierSum += mult;
    }
    const avgMultiplier = multiplierSum / safeDays;
    const endMultiplier = 1 + Math.min((currentStreak + safeDays) * 0.05, 0.5);

    // --- MODE 1: Calculate Required Study Hours ---
    const dailyEntPenalty = Math.max(0, (plannedEntHours - 2.0) * 50);
    const totalGrossExpNeeded = expGap + dailyEntPenalty * safeDays;

    // Study hours assuming streak stays alive (>= 2.0h/day)
    const rawHoursWithStreak = totalGrossExpNeeded / (100 * multiplierSum);

    // What if rawHoursWithStreak < 2.0? Check if they can reach it without a streak (1.0x mult + one-time -150 if breaking existing streak)
    const streakBreakHit = currentStreak > 0 ? 150 : 0;
    const rawHoursNoStreak =
      (totalGrossExpNeeded + streakBreakHit) / (100 * safeDays);

    const needsStreakToBeOptimal = rawHoursWithStreak >= 2.0 || rawHoursNoStreak >= 2.0;
    const requiredStudyHours =
      expGap === 0 && dailyEntPenalty === 0
        ? 0
        : needsStreakToBeOptimal
        ? Math.max(2.0, rawHoursWithStreak)
        : rawHoursNoStreak;

    // Bonus EXP saved solely because of streak multiplier
    const expSavedByStreak =
      requiredStudyHours >= 2.0
        ? Math.round(requiredStudyHours * 100 * (multiplierSum - safeDays))
        : 0;

    // --- MODE 2: Calculate Max Entertainment Allowed for Planned Study ---
    const keepsStreakInMode2 = plannedStudyHours >= 2.0;
    const grossStudyEarned = keepsStreakInMode2
      ? plannedStudyHours * 100 * multiplierSum
      : plannedStudyHours * 100 * safeDays - streakBreakHit;

    const surplusExp = grossStudyEarned - expGap;
    const isTargetReachable = surplusExp >= 0;
    const maxEntHours = isTargetReachable
      ? Math.min(24 - plannedStudyHours, 2.0 + surplusExp / (50 * safeDays))
      : 0;

    return {
      safeDays,
      avgMultiplier,
      endMultiplier,
      dailyEntPenalty: Math.round(dailyEntPenalty),
      requiredStudyHours,
      expSavedByStreak,
      isTargetReachable,
      maxEntHours,
      projectedEndExp: Math.round(currentExp + grossStudyEarned),
    };
  }, [days, currentStreak, expGap, plannedEntHours, plannedStudyHours, currentExp]);

  // Difficulty label for Mode 1
  const difficulty = useMemo(() => {
    const h = calculation.requiredStudyHours;
    if (h === 0) return { label: 'Goal Reached', color: 'text-emerald-400' };
    if (h <= 2.5) return { label: 'Chill Pace', color: 'text-emerald-400' };
    if (h <= 4.5) return { label: 'Steady Grind', color: 'text-indigo-300' };
    if (h <= 7.0) return { label: 'Heavy Push', color: 'text-amber-400' };
    return { label: 'Extreme / Demon Mode', color: 'text-rose-400' };
  }, [calculation.requiredStudyHours]);

  return (
    <section className="panel p-5 space-y-5">
      {/* Header & Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-300">
            <Target size={18} />
          </div>
          <div>
            <h2 className="font-display text-lg font-semibold tracking-tight">
              Rank & EXP Strategy Calculator
            </h2>
            <p className="text-xs text-zinc-400">
              Simulate daily study hours, streak multipliers, and safe phone limits
            </p>
          </div>
        </div>

        <div className="flex gap-1 rounded-xl bg-zinc-900 p-1">
          <button
            type="button"
            onClick={() => setMode('study_needed')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              mode === 'study_needed'
                ? 'bg-indigo-500/20 text-indigo-200'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Find Study Needed
          </button>
          <button
            type="button"
            onClick={() => setMode('ent_budget')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              mode === 'ent_budget'
                ? 'bg-indigo-500/20 text-indigo-200'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Find Phone Limit
          </button>
        </div>
      </div>

      {/* Controls Grid */}
      <div className="grid gap-4 sm:grid-cols-3">
        {/* 1. Target Type */}
        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1.5">
            Goal Type
          </label>
          <select
            value={targetType}
            onChange={(e) =>
              setTargetType(e.target.value as 'rank' | 'level' | 'exp' | 'rival')
            }
            className="w-full rounded-xl border border-white/10 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-indigo-400 focus:outline-none"
          >
            <option value="rank">Target Rank</option>
            <option value="level">Target Level</option>
            <option value="exp">Target EXP</option>
            {rivals.length > 0 && <option value="rival">Overtake Friend</option>}
          </select>
        </div>

        {/* 2. Target Value */}
        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1.5">
            {targetType === 'rank' && 'Choose Rank'}
            {targetType === 'level' && 'Choose Level'}
            {targetType === 'exp' && 'Desired Total EXP'}
            {targetType === 'rival' && 'Select Rival'}
          </label>

          {targetType === 'rank' && (
            <select
              value={targetRankLevel}
              onChange={(e) => setTargetRankLevel(Number(e.target.value))}
              className="w-full rounded-xl border border-white/10 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-indigo-400 focus:outline-none"
            >
              {RANKS.map((r) => (
                <option key={r.name} value={r.minLevel}>
                  {r.name} (Lvl {r.minLevel})
                </option>
              ))}
            </select>
          )}

          {targetType === 'level' && (
            <input
              type="number"
              min={1}
              max={100}
              value={targetLevel}
              onChange={(e) => setTargetLevel(Math.max(1, Number(e.target.value)))}
              className="w-full rounded-xl border border-white/10 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 tabular-nums focus:border-indigo-400 focus:outline-none"
            />
          )}

          {targetType === 'exp' && (
            <input
              type="number"
              min={0}
              step={100}
              value={targetExpInput}
              onChange={(e) => setTargetExpInput(Math.max(0, Number(e.target.value)))}
              className="w-full rounded-xl border border-white/10 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 tabular-nums focus:border-indigo-400 focus:outline-none"
            />
          )}

          {targetType === 'rival' && (
            <select
              value={selectedRivalId}
              onChange={(e) => setSelectedRivalId(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-indigo-400 focus:outline-none"
            >
              {rivals.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.username} ({r.total_exp.toLocaleString()} EXP)
                </option>
              ))}
            </select>
          )}
        </div>

        {/* 3. Timeframe (Days) */}
        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1.5">
            Deadline (Days)
          </label>
          <div className="flex gap-1.5">
            {[3, 7, 14, 30].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setDays(preset)}
                className={`flex-1 rounded-xl border py-2 text-xs font-medium transition ${
                  days === preset
                    ? 'border-indigo-400/50 bg-indigo-500/20 text-indigo-200'
                    : 'border-white/10 bg-zinc-900 text-zinc-400 hover:text-white'
                }`}
              >
                {preset}d
              </button>
            ))}
            <input
              type="number"
              min={1}
              max={365}
              value={days}
              onChange={(e) => setDays(Math.max(1, Number(e.target.value)))}
              aria-label="Custom days"
              className="w-16 rounded-xl border border-white/10 bg-zinc-900 px-2 py-2 text-center text-xs text-zinc-100 tabular-nums focus:border-indigo-400 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Interactive Slider depending on Mode */}
      <div className="rounded-xl border border-white/5 bg-zinc-900/60 p-4">
        {mode === 'study_needed' ? (
          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="flex items-center gap-1.5 font-medium text-zinc-300">
                <Gamepad2 size={14} className="text-indigo-400" />
                Planned Daily Phone Entertainment
              </span>
              <span className="font-semibold tabular-nums text-zinc-100">
                {plannedEntHours.toFixed(1)} hrs/day{' '}
                {plannedEntHours <= 2.0 ? (
                  <span className="text-emerald-400">(0 penalty)</span>
                ) : (
                  <span className="text-rose-400">
                    (-{calculation.dailyEntPenalty} EXP/day)
                  </span>
                )}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={6}
              step={0.5}
              value={plannedEntHours}
              onChange={(e) => setPlannedEntHours(Number(e.target.value))}
              className="w-full accent-indigo-400 cursor-pointer"
            />
            <div className="mt-1 flex justify-between text-[11px] text-zinc-500">
              <span>0h (Monk mode)</span>
              <span className="text-emerald-400/80">2.0h (Safe grace limit)</span>
              <span>6.0h (-300 EXP/day)</span>
            </div>
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="flex items-center gap-1.5 font-medium text-zinc-300">
                <Clock size={14} className="text-indigo-400" />
                Daily Study Commitment
              </span>
              <span className="font-semibold tabular-nums text-zinc-100">
                {plannedStudyHours.toFixed(1)} hrs/day{' '}
                {plannedStudyHours >= 2.0 ? (
                  <span className="text-emerald-400">(Streak active)</span>
                ) : (
                  <span className="text-amber-400">(Below 2h streak min)</span>
                )}
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={10}
              step={0.5}
              value={plannedStudyHours}
              onChange={(e) => setPlannedStudyHours(Number(e.target.value))}
              className="w-full accent-indigo-400 cursor-pointer"
            />
            <div className="mt-1 flex justify-between text-[11px] text-zinc-500">
              <span>0.5h</span>
              <span className="text-indigo-300/80">2.0h (Streak threshold)</span>
              <span>10.0h</span>
            </div>
          </div>
        )}
      </div>

      {/* Results Cards */}
      <div className="grid gap-3 sm:grid-cols-3">
        {/* Result 1: Target Summary */}
        <div className="rounded-xl border border-white/5 bg-zinc-900/80 p-3.5">
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <Trophy size={13} className="text-amber-400" />
            Target Milestone
          </div>
          <p className="mt-1 font-display text-lg font-semibold tabular-nums text-zinc-100">
            {goalExp.toLocaleString()} EXP
          </p>
          <p className="mt-0.5 text-xs text-zinc-400">
            Lvl {goalLevel} · {goalRank} (
            <span className="text-indigo-300">+{expGap.toLocaleString()} needed</span>)
          </p>
        </div>

        {/* Result 2: Primary Actionable Metric */}
        {mode === 'study_needed' ? (
          <div className="rounded-xl border border-indigo-400/30 bg-indigo-500/10 p-3.5">
            <div className="flex items-center justify-between text-xs text-indigo-200">
              <span className="flex items-center gap-1.5">
                <Clock size={13} />
                Required Study / Day
              </span>
              <span className={`font-medium ${difficulty.color}`}>
                {difficulty.label}
              </span>
            </div>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-white">
              {calculation.requiredStudyHours.toFixed(2)}{' '}
              <span className="text-sm font-normal text-zinc-300">hrs/day</span>
            </p>
            <p className="mt-0.5 text-xs text-zinc-400">
              Safe phone limit: <strong className="text-zinc-200">≤ 2.0 hrs/day</strong>
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-indigo-400/30 bg-indigo-500/10 p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-indigo-200">
              <Gamepad2 size={13} />
              Max Phone Allowance
            </div>
            {calculation.isTargetReachable ? (
              <>
                <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-white">
                  {calculation.maxEntHours.toFixed(2)}{' '}
                  <span className="text-sm font-normal text-zinc-300">hrs/day</span>
                </p>
                <p className="mt-0.5 text-xs text-zinc-400">
                  2.0h free +{' '}
                  <span className="text-emerald-400">
                    {Math.max(0, calculation.maxEntHours - 2.0).toFixed(2)}h EXP buffer
                  </span>
                </p>
              </>
            ) : (
              <>
                <p className="mt-1 flex items-center gap-1.5 font-display text-lg font-semibold text-rose-400">
                  <AlertTriangle size={16} />
                  Not Reachable
                </p>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Max reach: {calculation.projectedEndExp.toLocaleString()} EXP in{' '}
                  {calculation.safeDays}d
                </p>
              </>
            )}
          </div>
        )}

        {/* Result 3: Streak Leverage */}
        <div className="rounded-xl border border-white/5 bg-zinc-900/80 p-3.5">
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <Flame size={13} className="text-orange-400" />
            Streak Multiplier Effect
          </div>
          <p className="mt-1 font-display text-lg font-semibold tabular-nums text-zinc-100">
            {calculation.avgMultiplier.toFixed(2)}x{' '}
            <span className="text-xs font-normal text-zinc-400">
              avg (peaks at {calculation.endMultiplier.toFixed(2)}x)
            </span>
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-emerald-400">
            <Sparkles size={12} />
            {calculation.expSavedByStreak > 0
              ? `Saves +${calculation.expSavedByStreak.toLocaleString()} bonus EXP`
              : 'Keep ≥ 2h/day to build +5%/day bonus'}
          </p>
        </div>
      </div>
    </section>
  );
}