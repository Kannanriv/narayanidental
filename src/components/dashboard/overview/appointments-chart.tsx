"use client";

import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type ChartDay = { date: string; label: string; completed: number; booked: number; missed: number };

/** Validated categorical palette (scripts/validate_palette.js, light surface). Identity is never colour alone: legend + tooltip + table. */
const SERIES = [
  { key: "completed", label: "Completed", color: "#22a58c" },
  { key: "booked", label: "Booked", color: "#0f6fa0" },
  { key: "missed", label: "No-show", color: "#d68418" },
] as const;

type TipProps = { active?: boolean; label?: string | number; payload?: readonly { payload?: unknown }[] };

function Tip({ active, payload }: TipProps) {
  const d = payload?.[0]?.payload as ChartDay | undefined;
  if (!active || !d) return null;
  const total = d.completed + d.booked + d.missed;
  return (
    <div className="rounded-xl border border-line bg-white px-3 py-2 text-xs shadow-lift">
      <p className="mb-1 font-semibold text-ink">{d.label}</p>
      {SERIES.map((s) => (
        <p key={s.key} className="flex items-center justify-between gap-4 text-ink-soft">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="size-2 rounded-sm" style={{ background: s.color }} />
            {s.label}
          </span>
          <span className="font-semibold text-ink tabular">{d[s.key]}</span>
        </p>
      ))}
      <p className="mt-1 flex justify-between border-t border-line pt-1 text-muted">
        Total <span className="font-semibold text-ink tabular">{total}</span>
      </p>
    </div>
  );
}

export function AppointmentsChart({ data, todayLabel }: { data: ChartDay[]; todayLabel: string }) {
  return (
    <figure>
      <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft" aria-hidden>
        {SERIES.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </div>
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -20 }} barCategoryGap="22%">
            <CartesianGrid vertical={false} stroke="#e7f0ee" />
            <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "#dbe5e2" }} tick={{ fontSize: 11, fill: "#6b8189" }} interval={0} tickMargin={6} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#6b8189" }} width={44} />
            <ReferenceLine x={todayLabel} stroke="#0f2a33" strokeDasharray="3 3" label={{ value: "Today", position: "top", fontSize: 10, fill: "#0f2a33" }} />
            <Tooltip content={(p) => <Tip {...(p as TipProps)} />} cursor={{ fill: "rgb(15 42 51 / 0.04)" }} />
            {SERIES.map((s, i) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.label}
                stackId="a"
                fill={s.color}
                stroke="#ffffff"
                strokeWidth={1}
                radius={i === SERIES.length - 1 ? [4, 4, 0, 0] : 0}
                maxBarSize={28}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="sr-only">Appointments per day for the past week and the coming week, split by completed, booked and no-show.</figcaption>
      <table className="sr-only">
        <thead>
          <tr>
            <th>Day</th>
            {SERIES.map((s) => (
              <th key={s.key}>{s.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.date}>
              <td>{d.label}</td>
              <td>{d.completed}</td>
              <td>{d.booked}</td>
              <td>{d.missed}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
