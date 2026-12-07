'use client';
import { useEffect, useState } from 'react';

export default function XpBar({ pct, barClass }: { pct: number; barClass: string }) {
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const id = requestAnimationFrame(() => setWidth(pct));
    return () => cancelAnimationFrame(id);
  }, [pct]);

  return (
    <div
      className="relative h-3.5 w-full overflow-hidden rounded-full bg-zinc-800 ring-1 ring-inset ring-white/5"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
    >
      <div
        className={`relative h-full overflow-hidden rounded-full bg-gradient-to-r ${barClass} transition-[width] duration-1000 ease-out`}
        style={{ width: `${width}%` }}
      >
        <div className="absolute inset-y-0 left-0 w-1/4 animate-sheen bg-gradient-to-r from-transparent via-white/40 to-transparent motion-reduce:hidden" />
      </div>
    </div>
  );
}
