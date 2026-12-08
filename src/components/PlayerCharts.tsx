'use client';
import { useMemo, useState } from 'react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { addDays, formatDateLabel } from '@/lib/game';
import type { TimelinePoint } from '@/lib/types';

interface ChartLog {
  date: string;
  study: number; // minutes
  ent: number;   // minutes
  delta: number;
}

const RANGES = [
  { label: '14 days', days: 14 },
  { label: '30 days', days: 30 },
  { label: '90 days', days: 90 },
  { label: 'All time', days: 0 },
] as const;

const axis = { stroke: '#52525b', fontSize: 12, tickLine: false, axisLine: false } as const;
const tooltipStyle = { background: '#18181b', border: '1px solid #3f3f46', borderRadius: 12, color: '#f4f4f5', fontSize: 13 };
const tsLabel = (ts: number) => formatDateLabel(new Date(ts).toISOString().slice(0, 10));

function ChartCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="panel p-4 sm:p-5">
      <h3 className="font-display text-base font-semibold">{title}</h3>
      {subtitle && <p className="mt-0.5 text-xs text-zinc-500">{subtitle}</p>}
      <div className="mt-4 h-64 w-full">{children}</div>
    </section>
  );
}

export default function PlayerCharts({ today, logs, timeline }: { today: string; logs: ChartLog[]; timeline: TimelinePoint[] }) {
  const [days, setDays] = useState<number>(30);

  const start = useMemo(() => (days > 0 ? addDays(today, -(days - 1)) : (logs[0]?.date ?? today)), [days, today, logs]);

  const daily = useMemo(() => {
    const byDate = new Map(logs.map((l) => [l.date, l]));
    const rows: { date: string; label: string; study: number | null; ent: number | null; delta: number | null }[] = [];
    for (let d = start; d <= today; d = addDays(d, 1)) {
      const l = byDate.get(d);
      rows.push({ date: d, label: formatDateLabel(d), study: l?.study ?? null, ent: l?.ent ?? null, delta: l?.delta ?? null });
    }
    return rows;
  }, [logs, start, today]);

  const series = useMemo(() => {
    const startTs = Date.parse(`${start}T00:00:00Z`);
    const todayTs = Date.parse(`${today}T00:00:00Z`);
    const inRange = timeline.filter((p) => p.ts >= startTs);
    const before = timeline.filter((p) => p.ts < startTs).at(-1);
    const pts = before ? [{ ...before, ts: startTs }, ...inRange] : inRange;
    const last = pts.at(-1);
    return last && last.ts < todayTs ? [...pts, { ...last, ts: todayTs }] : pts;
  }, [timeline, start, today]);

  if (logs.length === 0) {
    return (
      <div className="panel p-8 text-center text-sm text-zinc-500">
        No logs yet. Charts appear after the first logged day.
      </div>
    );
  }

  const xTicks = { interval: 'preserveStartEnd' as const, minTickGap: 24 };

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Chart range" className="flex flex-wrap gap-2">
        {RANGES.map((r) => (
          <button
            key={r.label}
            onClick={() => setDays(r.days)}
            aria-pressed={days === r.days}
            className={`rounded-lg px-3 py-1.5 text-sm transition-colors ${days === r.days ? 'bg-indigo-500/20 text-indigo-200 ring-1 ring-indigo-400/40' : 'bg-zinc-900 text-zinc-400 hover:text-white'}`}
          >
            {r.label}
          </button>
        ))}
      </div>

      <ChartCard title="Study vs. entertainment" subtitle="Bars are study minutes, the line is phone entertainment. Dashed lines mark the 120m study minimum and the 120m entertainment limit.">
        <ResponsiveContainer>
          <ComposedChart data={daily} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
            <CartesianGrid stroke="#27272a" vertical={false} />
            <XAxis dataKey="label" {...axis} {...xTicks} />
            <YAxis {...axis} unit="m" />
            <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(255,255,255,0.04)' }} formatter={(v: number, name: string) => [`${v}m`, name]} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <ReferenceLine y={120} stroke="#34d399" strokeDasharray="6 4" label={{ value: 'Study min 120m', position: 'insideTopLeft', fill: '#34d399', fontSize: 11 }} />
            <ReferenceLine y={120} stroke="#fb7185" strokeDasharray="2 6" label={{ value: 'Phone limit 120m', position: 'insideBottomRight', fill: '#fb7185', fontSize: 11 }} />
            <Bar dataKey="study" name="Study" fill="#818cf8" radius={[4, 4, 0, 0]} maxBarSize={28} />
            <Line dataKey="ent" name="Entertainment" stroke="#fb7185" strokeWidth={2} dot={{ r: 2.5 }} connectNulls />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Cumulative EXP" subtitle="Total EXP after each day, including penalties.">
        <ResponsiveContainer>
          <AreaChart data={series} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
            <defs>
              <linearGradient id="expFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#a78bfa" stopOpacity={0.5} />
                <stop offset="100%" stopColor="#a78bfa" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#27272a" vertical={false} />
            <XAxis dataKey="ts" type="number" scale="time" domain={['dataMin', 'dataMax']} tickFormatter={tsLabel} {...axis} {...xTicks} />
            <YAxis {...axis} />
            <Tooltip contentStyle={tooltipStyle} labelFormatter={(v: number) => tsLabel(v)} formatter={(v: number) => [`${Math.round(v).toLocaleString('en-US')} EXP`, 'Total']} />
            <Area type="monotone" dataKey="exp" stroke="#a78bfa" strokeWidth={2.5} fill="url(#expFill)" />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="EXP gained or lost per day" subtitle="Green days earned EXP, red days lost it.">
        <ResponsiveContainer>
          <BarChart data={daily} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
            <CartesianGrid stroke="#27272a" vertical={false} />
            <XAxis dataKey="label" {...axis} {...xTicks} />
            <YAxis {...axis} />
            <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(255,255,255,0.04)' }} formatter={(v: number) => [`${v > 0 ? '+' : ''}${v} EXP`, 'Change']} />
            <ReferenceLine y={0} stroke="#52525b" />
            <Bar dataKey="delta" radius={[4, 4, 0, 0]} maxBarSize={28}>
              {daily.map((d) => (
                <Cell key={d.date} fill={(d.delta ?? 0) >= 0 ? '#34d399' : '#fb7185'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Streak history" subtitle="Consecutive days with at least 120 minutes of study.">
        <ResponsiveContainer>
          <AreaChart data={series} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
            <defs>
              <linearGradient id="streakFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fb923c" stopOpacity={0.5} />
                <stop offset="100%" stopColor="#fb923c" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#27272a" vertical={false} />
            <XAxis dataKey="ts" type="number" scale="time" domain={['dataMin', 'dataMax']} tickFormatter={tsLabel} {...axis} {...xTicks} />
            <YAxis {...axis} allowDecimals={false} />
            <Tooltip contentStyle={tooltipStyle} labelFormatter={(v: number) => tsLabel(v)} formatter={(v: number) => [`${v} days`, 'Streak']} />
            <Area type="stepAfter" dataKey="streak" stroke="#fb923c" strokeWidth={2.5} fill="url(#streakFill)" />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
}