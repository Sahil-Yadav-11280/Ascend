'use client';

import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';

interface PlayerBasic {
  id: string;
  username: string;
}

interface LogEntry {
  user_id: string;
  log_date: string; // YYYY-MM-DD
  exp_delta: number;
}

interface ArenaExpChartProps {
  players: PlayerBasic[];
  logs: LogEntry[];
  currentUserId?: string;
}

const PLAYER_COLORS = [
  '#818cf8', // Indigo
  '#34d399', // Emerald
  '#fbbf24', // Amber
  '#f43f5e', // Rose
  '#38bdf8', // Sky
  '#c084fc', // Purple
  '#fb923c', // Orange
  '#2dd4bf', // Teal
];

export default function ArenaExpChart({
  players,
  logs,
  currentUserId,
}: ArenaExpChartProps) {
  const [days, setDays] = useState<7 | 14 | 30>(14);
  const [hiddenIds, setHiddenIds] = useState<Record<string, boolean>>({});

  const togglePlayer = (id: string) => {
    setHiddenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const chartData = useMemo(() => {
    const today = new Date();
    const dateKeys: string[] = [];

    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      dateKeys.push(d.toLocaleDateString('en-CA')); // YYYY-MM-DD in local time
    }

    const logMap = new Map<string, number>();
    for (const log of logs) {
      logMap.set(`${log.user_id}_${log.log_date}`, Number(log.exp_delta) || 0);
    }

    return dateKeys.map((dateStr) => {
      const label = new Date(`${dateStr}T00:00:00`).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });

      const row: Record<string, string | number> = { date: label };
      for (const p of players) {
        row[p.username] = logMap.get(`${p.id}_${dateStr}`) ?? 0;
      }
      return row;
    });
  }, [players, logs, days]);

  return (
    <div className="panel p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold tracking-tight">
            Daily EXP Battle
          </h2>
          <p className="text-xs text-zinc-400">
            Daily EXP gains & penalties across all players. Click a name to toggle.
          </p>
        </div>

        <div className="flex gap-1 rounded-xl bg-zinc-900 p-1">
          {([7, 14, 30] as const).map((range) => (
            <button
              key={range}
              type="button"
              onClick={() => setDays(range)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                days === range
                  ? 'bg-indigo-500/20 text-indigo-200'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {range}D
            </button>
          ))}
        </div>
      </div>

      {/* Player filter pills */}
      <div className="mt-4 flex flex-wrap gap-2">
        {players.map((player, idx) => {
          const color = PLAYER_COLORS[idx % PLAYER_COLORS.length];
          const isHidden = !!hiddenIds[player.id];
          const isYou = player.id === currentUserId;

          return (
            <button
              key={player.id}
              type="button"
              onClick={() => togglePlayer(player.id)}
              className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                isHidden
                  ? 'border-white/5 bg-zinc-900/40 text-zinc-500 opacity-50'
                  : 'border-white/10 bg-zinc-900/80 text-zinc-200 hover:border-white/20'
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: color }}
              />
              <span>
                {player.username}
                {isYou ? ' (you)' : ''}
              </span>
            </button>
          );
        })}
      </div>

      {/* Multi-player line chart */}
      <div className="mt-4 h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={chartData}
            margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="rgba(255,255,255,0.06)"
              vertical={false}
            />
            <XAxis
              dataKey="date"
              stroke="#71717a"
              fontSize={11}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              stroke="#71717a"
              fontSize={11}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#18181b',
                borderColor: 'rgba(255,255,255,0.1)',
                borderRadius: '0.75rem',
                fontSize: '12px',
              }}
              formatter={(value, name) => {
                const num = Number(value ?? 0);
                return [`${num >= 0 ? '+' : ''}${num} EXP`, String(name)];
              }}
            />
            <ReferenceLine y={0} stroke="rgba(255,255,255,0.15)" strokeDasharray="4 4" />

            {players.map((player, idx) => {
              if (hiddenIds[player.id]) return null;
              const color = PLAYER_COLORS[idx % PLAYER_COLORS.length];

              return (
                <Line
                  key={player.id}
                  type="monotone"
                  dataKey={player.username}
                  stroke={color}
                  strokeWidth={player.id === currentUserId ? 3 : 2}
                  dot={{ r: 3, fill: color }}
                  activeDot={{ r: 5 }}
                />
              );
            })}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}