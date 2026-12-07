import { Flame, ShieldCheck, Shield } from 'lucide-react';
import Avatar from './Avatar';
import HeroCardModals from './HeroCardModals';
import RankBadge, { RankEmblem } from './RankBadge';
import XpBar from './XpBar';
import { GAME, fmtInt, getLevelProgress, getRank } from '@/lib/game';
import type { Profile } from '@/lib/types';

type ProfileWithAvatar = Profile & {
  display_name?: string | null;
  avatar_url?: string | null;
};

export default function HeroCard({ profile, isSelf = false }: { profile: Profile; isSelf?: boolean }) {
  const extended = profile as ProfileWithAvatar;
  const displayName = extended.display_name || profile.username;
  const avatarUrl = extended.avatar_url ?? null;

  const progress = getLevelProgress(profile.total_exp);
  const rank = getRank(progress.level);
  const streak = profile.current_streak;
  const flameColor = streak >= 10 ? 'text-amber-300' : streak > 0 ? 'text-orange-400' : 'text-zinc-600';

  return (
    <section className="panel relative overflow-hidden p-5 sm:p-6">
      <div className={`pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full opacity-20 blur-3xl bg-gradient-to-br ${rank.bar}`} />
      <div className="relative flex items-start justify-between gap-3">
        <div className="flex items-center gap-4 min-w-0">
          <Avatar
            seed={profile.avatar_seed}
            name={displayName}
            size={72}
            avatarUrl={avatarUrl}
          />
          <div className="min-w-0">
            <p className="truncate font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              {displayName}
              {extended.display_name && (
                <span className="ml-2 align-middle text-sm font-normal text-zinc-400">@{profile.username}</span>
              )}
              {isSelf && <span className="ml-2 align-middle text-xs font-normal text-zinc-500">you</span>}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <RankEmblem level={progress.level} size={22} />
              <RankBadge level={progress.level} />
              <span className="text-sm text-zinc-400">Level {progress.level}</span>
            </div>
          </div>
        </div>

        {isSelf && <HeroCardModals />}
      </div>

      <div className="relative mt-6">
        <div className="mb-2 flex items-baseline justify-between text-sm">
          <span className="font-medium text-zinc-100">
            {fmtInt(profile.total_exp)} <span className="text-zinc-500">/ {fmtInt(progress.next)} XP</span>
          </span>
          <span className="text-zinc-500">{fmtInt(progress.remaining)} to level {progress.level + 1}</span>
        </div>
        <XpBar pct={progress.pct} barClass={rank.bar} />
      </div>

      <div className="relative mt-5 grid grid-cols-2 gap-3">
        <div className="flex items-center gap-3 rounded-xl bg-zinc-950/60 p-3 ring-1 ring-white/5">
          <Flame size={30} className={`${flameColor} ${streak > 0 ? 'animate-flicker motion-reduce:animate-none' : ''}`} fill={streak > 0 ? 'currentColor' : 'none'} />
          <div>
            <p className="font-display text-xl font-semibold leading-none">
              {streak} <span className="text-sm font-normal text-zinc-400">{streak === 1 ? 'day' : 'days'}</span>
            </p>
            <p className="mt-1 text-xs text-zinc-500">Best {profile.longest_streak}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-xl bg-zinc-950/60 p-3 ring-1 ring-white/5">
          <div className="flex gap-1">
            {Array.from({ length: GAME.MAX_SHIELDS }).map((_, i) =>
              i < profile.streak_shields ? (
                <ShieldCheck key={i} size={26} className="text-cyan-300 drop-shadow-[0_0_8px_rgba(103,232,249,0.6)]" />
              ) : (
                <Shield key={i} size={26} className="text-zinc-700" />
              ),
            )}
          </div>
          <div>
            <p className="font-display text-xl font-semibold leading-none">
              {profile.streak_shields}
              <span className="text-sm font-normal text-zinc-400">/{GAME.MAX_SHIELDS}</span>
            </p>
            <p className="mt-1 text-xs text-zinc-500">Streak shields</p>
          </div>
        </div>
      </div>
    </section>
  );
}