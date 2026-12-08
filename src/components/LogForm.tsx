'use client';
import { useMemo, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Loader2, ShieldCheck, Sparkles } from 'lucide-react';
import { calculateLogOutcome, fmtInt, fmtMinutes, fmtSigned, formatDateLabel, levelFromExp } from '@/lib/game';
import type { LogSubmitResult } from '@/lib/types';

interface Props {
  totalExp: number;
  currentStreak: number;
  streakShields: number;
  lastLogDate: string | null;
  today: string;
  yesterday: string;
  yesterdayOpen: boolean;
  loggedDates: string[];
}

const parseMins = (v: string) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(1440, Math.max(0, Math.round(n))) : 0;
};

export default function LogForm({ totalExp, currentStreak, streakShields, lastLogDate, today, yesterday, yesterdayOpen, loggedDates }: Props) {
  const router = useRouter();
  const todayFree = !loggedDates.includes(today);
  const yesterdayFree = yesterdayOpen && !loggedDates.includes(yesterday) && !loggedDates.includes(today);
  const [date, setDate] = useState(todayFree ? today : yesterdayFree ? yesterday : today);
  const [study, setStudy] = useState('');
  const [ent, setEnt] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ r: LogSubmitResult; leveledUp: boolean } | null>(null);

  const noneFree = !todayFree && !yesterdayFree;
  const studyMins = parseMins(study);
  const entMins = parseMins(ent);
  const excessEntMins = Math.max(0, entMins - 120);

  const outcome = useMemo(
    () => calculateLogOutcome({ studyMinutes: studyMins, entertainmentMinutes: entMins, currentStreak, streakShields, totalExp }),
    [studyMins, entMins, currentStreak, streakShields, totalExp],
  );
  const skipsYesterday = date === today && yesterdayFree === false && yesterdayOpen && !loggedDates.includes(yesterday) && lastLogDate !== null && lastLogDate < yesterday;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    if (study === '' || ent === '') {
      setError('Enter both study and entertainment minutes. Use 0 if none.');
      return;
    }
    const s = Number(study);
    const n = Number(ent);
    if (!Number.isFinite(s) || !Number.isFinite(n) || !Number.isInteger(s) || !Number.isInteger(n) || s < 0 || s > 1440 || n < 0 || n > 1440) {
      setError('Minutes must be whole numbers between 0 and 1440.');
      return;
    }
    setSaving(true);
    const prevLevel = levelFromExp(totalExp);
    try {
      const res = await fetch('/api/logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ log_date: date, study_minutes: s, entertainment_minutes: n, note }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? 'Could not save your log.');
      } else {
        const r = json.result as LogSubmitResult;
        setResult({ r, leveledUp: levelFromExp(r.total_exp) > prevLevel });
        setStudy('');
        setEnt('');
        setNote('');
        router.refresh();
      }
    } catch {
      setError('Network error. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  const hasInput = study !== '' || ent !== '';

  return (
    <section className="panel p-5 sm:p-6">
      <h2 className="font-display text-lg font-semibold">Log your day</h2>

      {noneFree && !result ? (
        <p className="mt-3 rounded-xl bg-emerald-500/10 p-4 text-sm text-emerald-200 ring-1 ring-emerald-400/20">
          You logged {formatDateLabel(today)}. The next log opens at 5:30 AM IST.
        </p>
      ) : (
        <form onSubmit={onSubmit} className="mt-4 space-y-4">
          <fieldset>
            <legend className="mb-1.5 text-sm text-zinc-400">Date</legend>
            <div className="grid grid-cols-2 gap-2">
              {[
                { value: today, label: 'Today', free: todayFree },
                { value: yesterday, label: 'Yesterday', free: yesterdayFree },
              ].map((opt) => (
                <label
                  key={opt.value}
                  className={`flex cursor-pointer flex-col rounded-xl border px-3 py-2.5 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-indigo-400 ${
                    date === opt.value ? 'border-indigo-400/60 bg-indigo-500/10' : 'border-zinc-800 bg-zinc-950/50'
                  } ${opt.free ? '' : 'cursor-not-allowed opacity-40'}`}
                >
                  <input type="radio" name="date" className="sr-only" value={opt.value} checked={date === opt.value} disabled={!opt.free} onChange={() => setDate(opt.value)} />
                  <span className="font-medium">{opt.label}</span>
                  <span className="text-xs text-zinc-500">{formatDateLabel(opt.value)}</span>
                </label>
              ))}
            </div>
            {!yesterdayOpen && <p className="mt-1.5 text-xs text-zinc-500">Yesterday is open until 5:30 AM IST, so late-night sessions still count.</p>}
          </fieldset>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1.5 block text-sm text-zinc-400">Study minutes</span>
              <input type="number" inputMode="numeric" min={0} max={1440} step={1} value={study} onChange={(e) => setStudy(e.target.value)} placeholder="150" className="input" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm text-zinc-400">Phone entertainment minutes</span>
              <input type="number" inputMode="numeric" min={0} max={1440} step={1} value={ent} onChange={(e) => setEnt(e.target.value)} placeholder="60" className="input" />
            </label>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-sm text-zinc-400">Study note (optional)</span>
            <input type="text" maxLength={280} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Finished organic chemistry chapter 4" className="input" />
          </label>

          <div className="rounded-xl bg-zinc-950/70 p-4 ring-1 ring-white/5" aria-live="polite">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-zinc-400">{hasInput ? 'EXP you will earn' : 'Live EXP preview'}</span>
              <span className={`font-display text-2xl font-semibold tabular-nums ${outcome.expDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                {fmtSigned(outcome.expDelta)}
              </span>
            </div>
            <dl className="mt-3 space-y-1.5 text-sm">
              <Row label={`Study (${fmtMinutes(studyMins)} × 100/60)`} value={fmtSigned(outcome.baseExp)} />
              {outcome.qualified && <Row label={`Streak bonus (+${Math.round((outcome.multiplier - 1) * 100)}%, day ${outcome.newStreak})`} value={fmtSigned(outcome.bonusExp)} tone="good" />}
              {outcome.entertainmentPenalty > 0 && <Row label={`Phone time over 120m (${fmtMinutes(excessEntMins)} × 50/60)`} value={fmtSigned(-outcome.entertainmentPenalty)} tone="bad" />}
              {outcome.streakBroken && <Row label="Under 120m of study: streak breaks" value={fmtSigned(-outcome.breakPenalty)} tone="bad" />}
            </dl>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-white/5 pt-3 text-xs text-zinc-400">
              <span>Streak {currentStreak} → {outcome.newStreak}</span>
              <span>Level {levelFromExp(totalExp)} → {outcome.newLevel}</span>
              <span>Total {fmtInt(totalExp)} → {fmtInt(outcome.newTotalExp)}</span>
            </div>
            {outcome.shieldUsed && (
              <p className="mt-3 flex items-center gap-2 text-sm text-cyan-200"><ShieldCheck size={16} /> A Streak Shield will protect your streak.</p>
            )}
            {outcome.shieldEarned && (
              <p className="mt-3 flex items-center gap-2 text-sm text-cyan-200"><ShieldCheck size={16} /> You earn a Streak Shield at this streak.</p>
            )}
          </div>

          {skipsYesterday && (
            <p className="flex items-start gap-2 rounded-xl bg-amber-500/10 p-3 text-sm text-amber-200 ring-1 ring-amber-400/20">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              Yesterday has no log. Logging today first closes it as a missed day, which uses a shield or breaks your streak.
            </p>
          )}

          {error && <p role="alert" className="rounded-xl bg-rose-500/10 p-3 text-sm text-rose-200 ring-1 ring-rose-400/20">{error}</p>}

          <button type="submit" disabled={saving} className="btn-primary w-full">
            {saving ? <Loader2 size={18} className="animate-spin" /> : null}
            {saving ? 'Submitting…' : 'Submit log'}
          </button>
        </form>
      )}

      {result && (
        <div role="status" className="mt-4 rounded-xl bg-indigo-500/10 p-4 ring-1 ring-indigo-400/30">
          <p className="flex items-center gap-2 font-display text-lg font-semibold">
            <Sparkles size={18} className="text-indigo-300" />
            Log saved: <span className={result.r.exp_delta >= 0 ? 'text-emerald-300' : 'text-rose-300'}>{fmtSigned(result.r.exp_delta)} EXP</span>
          </p>
          <ul className="mt-1.5 space-y-0.5 text-sm text-zinc-300">
            {result.leveledUp && <li>Level up! You are now level {levelFromExp(result.r.total_exp)}.</li>}
            {result.r.shield_earned && <li>You earned a Streak Shield.</li>}
            {result.r.shield_used && <li>A Streak Shield protected your streak.</li>}
            {result.r.streak_broken && <li>Your streak was reset. Aim for 120 minutes tomorrow.</li>}
            {result.r.qualified && <li>Streak is now {result.r.current_streak} {result.r.current_streak === 1 ? 'day' : 'days'}.</li>}
          </ul>
        </div>
      )}
    </section>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: 'good' | 'bad' }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-zinc-400">{label}</dt>
      <dd className={`tabular-nums ${tone === 'good' ? 'text-emerald-300' : tone === 'bad' ? 'text-rose-300' : 'text-zinc-200'}`}>{value}</dd>
    </div>
  );
}