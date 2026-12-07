import { Crown, Gem, Medal, Shield, Star, Swords, type LucideIcon } from 'lucide-react';
import { getRank, type RankKey } from '@/lib/game';

const ICONS: Record<RankKey, LucideIcon> = {
  bronze: Medal,
  silver: Shield,
  gold: Swords,
  platinum: Star,
  diamond: Gem,
  grandmaster: Crown,
};

export function RankEmblem({ level, size = 56 }: { level: number; size?: number }) {
  const rank = getRank(level);
  const Icon = ICONS[rank.key];
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-2xl border ${rank.bg} ${rank.border} ${rank.text} ${rank.glow}`}
      style={{ width: size, height: size }}
      title={rank.title}
    >
      <Icon size={size * 0.5} strokeWidth={1.75} />
    </div>
  );
}

export default function RankBadge({ level, className = '' }: { level: number; className?: string }) {
  const rank = getRank(level);
  const Icon = ICONS[rank.key];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${rank.bg} ${rank.border} ${rank.text} ${className}`}
    >
      <Icon size={13} strokeWidth={2} />
      {rank.title}
    </span>
  );
}
