import type { LucideIcon } from 'lucide-react';

export default function StatCard({ icon: Icon, label, value, hint }: { icon: LucideIcon; label: string; value: string; hint?: string }) {
  return (
    <div className="panel p-4">
      <div className="flex items-center gap-2 text-sm text-zinc-400">
        <Icon size={16} className="text-zinc-500" />
        {label}
      </div>
      <p className="mt-2 font-display text-2xl font-semibold tracking-tight">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-zinc-500">{hint}</p>}
    </div>
  );
}
