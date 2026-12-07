interface AvatarProps {
  seed: string;
  name: string;
  size?: number;
  avatarUrl?: string | null;
}

const GRADIENTS = [
  'from-emerald-400 to-teal-600',
  'from-indigo-400 to-purple-600',
  'from-amber-400 to-orange-600',
  'from-rose-400 to-pink-600',
  'from-sky-400 to-blue-600',
  'from-violet-400 to-fuchsia-600',
];

function hashSeed(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h << 5) - h + str.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

export default function Avatar({ seed, name, size = 40, avatarUrl }: AvatarProps) {
  const gradient = GRADIENTS[hashSeed(seed || name) % GRADIENTS.length];
  const initials = (name || 'PL').slice(0, 2).toUpperCase();

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative shrink-0 overflow-hidden rounded-2xl bg-gradient-to-br ${gradient} flex items-center justify-center font-display font-semibold text-white select-none`}
    >
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt={name}
          className="h-full w-full object-cover"
        />
      ) : (
        <span style={{ fontSize: Math.max(12, Math.round(size * 0.36)) }}>
          {initials}
        </span>
      )}
    </div>
  );
}