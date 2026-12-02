"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const AXIS = { fontSize: 10, fill: "var(--muted)" };
const COLORS = ["#0F5C5A", "#D9A441", "#2B7BA8", "#B3122D", "#1F3A8A", "#E2725B", "#4B958B"];

export function SubmissionsArea({
  data,
  height = 240,
}: {
  data: { label: string; count: number }[];
  height?: number;
}) {
  return (
    <div style={{ height }} role="img" aria-label="Responses over time">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="areaTeal" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0F5C5A" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#0F5C5A" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} width={34} />
          <Tooltip
            cursor={{ stroke: "#0F5C5A", strokeDasharray: "3 3" }}
            contentStyle={{
              borderRadius: 10,
              border: "1px solid var(--border)",
              background: "var(--surface)",
              color: "var(--foreground)",
              fontSize: 12,
              boxShadow: "var(--shadow-soft)",
            }}
          />
          <Area type="monotone" dataKey="count" name="Responses" stroke="#0F5C5A" strokeWidth={2.2} fill="url(#areaTeal)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StatusDonut({ data, height = 220 }: { data: { status: string; count: number }[]; height?: number }) {
  const total = data.reduce((sum, entry) => sum + entry.count, 0);
  return (
    <div className="relative" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data.filter((entry) => entry.count > 0)}
            dataKey="count"
            nameKey="status"
            innerRadius="62%"
            outerRadius="88%"
            paddingAngle={2}
            strokeWidth={0}
          >
            {data
              .filter((entry) => entry.count > 0)
              .map((entry, index) => (
                <Cell key={entry.status} fill={COLORS[index % COLORS.length]} />
              ))}
          </Pie>
          <Tooltip
            contentStyle={{
              borderRadius: 10,
              border: "1px solid var(--border)",
              background: "var(--surface)",
              color: "var(--foreground)",
              fontSize: 12,
            }}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-serif text-3xl text-teal-800 dark:text-teal-300">{total}</span>
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">Responses</span>
      </div>
    </div>
  );
}

export function FormBarChart({
  data,
  height = 260,
}: {
  data: { title: string; count: number }[];
  height?: number;
}) {
  return (
    <div style={{ height }} role="img" aria-label="Responses per form">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data.slice(0, 6)} layout="vertical" margin={{ left: 4, right: 12, top: 4, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
          <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
          <YAxis type="category" dataKey="title" width={110} tick={{ ...AXIS, fontSize: 9 }} tickLine={false} axisLine={false} />
          <Tooltip
            contentStyle={{
              borderRadius: 10,
              border: "1px solid var(--border)",
              background: "var(--surface)",
              color: "var(--foreground)",
              fontSize: 12,
            }}
          />
          <Bar dataKey="count" name="Responses" radius={[0, 6, 6, 0]} fill="#0F5C5A" barSize={14} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PeakHoursChart({ data, height = 180 }: { data: { hour: number; count: number }[]; height?: number }) {
  return (
    <div style={{ height }} role="img" aria-label="Responses by hour of day">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 4, left: -22, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="hour"
            tick={AXIS}
            tickLine={false}
            axisLine={false}
            tickFormatter={(value: number) => `${value}h`}
            interval={2}
          />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} width={32} />
          <Tooltip
            contentStyle={{
              borderRadius: 10,
              border: "1px solid var(--border)",
              background: "var(--surface)",
              color: "var(--foreground)",
              fontSize: 12,
            }}
            labelFormatter={(value) => `${value}:00`}
          />
          <Bar dataKey="count" name="Responses" fill="#D9A441" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ChoiceBarChart({ data }: { data: { label: string; count: number }[] }) {
  return (
    <div style={{ height: Math.max(120, data.length * 36) }} role="img" aria-label="Answer breakdown">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 2, right: 16, top: 2, bottom: 2 }}>
          <XAxis type="number" hide allowDecimals={false} />
          <YAxis type="category" dataKey="label" width={120} tick={{ ...AXIS, fontSize: 10 }} tickLine={false} axisLine={false} />
          <Tooltip
            contentStyle={{
              borderRadius: 10,
              border: "1px solid var(--border)",
              background: "var(--surface)",
              color: "var(--foreground)",
              fontSize: 12,
            }}
          />
          <Bar dataKey="count" name="Answers" fill="#2B7BA8" radius={[0, 5, 5, 0]} barSize={16} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
