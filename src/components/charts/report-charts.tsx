"use client";

import { Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartCard, Legend, TipBox } from "./chart-card";
import { AXIS_TEXT, GRID, PRIMARY, SERIES, dayLabel, formatValue, type ValueKind } from "./format";

const tick = { fill: AXIS_TEXT, fontSize: 12 };
const axisLabel = (value: string, angle = 0) =>
  angle ? { value, angle, position: "insideLeft" as const, offset: 4, style: { fill: AXIS_TEXT, fontSize: 12, textAnchor: "middle" as const } } : { value, position: "insideBottom" as const, offset: -4, style: { fill: AXIS_TEXT, fontSize: 12 } };

type TipProps = { active?: boolean; payload?: readonly { value?: unknown; payload?: unknown }[]; label?: unknown };

/** Daily money received. */
export function RevenueByDayChart({ data, unitLabel }: { data: { day: string; net: number; count: number }[]; unitLabel: string }) {
  const total = data.reduce((s, d) => s + d.net, 0);
  const many = data.length > 45;
  return (
    <ChartCard
      title="Revenue by day"
      caption={`Money received each day (${unitLabel}), net of refunds, by the date it was paid.`}
      empty={total === 0 ? "No payments were received in this period." : null}
      table={{
        columns: [{ label: "Date" }, { label: "Receipts", align: "right" }, { label: "Net received", align: "right" }],
        rows: data.map((d) => [dayLabel(d.day, true), d.count, formatValue(d.net, "inr")]),
      }}
      className="lg:col-span-2"
    >
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data} margin={{ top: 8, right: 12, bottom: 16, left: 12 }} barCategoryGap={many ? 1 : "18%"}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="day" tickFormatter={(d: string) => dayLabel(d)} tick={tick} tickLine={false} axisLine={{ stroke: GRID }} minTickGap={24} label={axisLabel("Date (IST)")} />
          <YAxis tickFormatter={(v: number) => formatValue(v, "inr", true)} tick={tick} tickLine={false} axisLine={false} width={64} label={axisLabel("Received (₹)", -90)} />
          <Tooltip
            cursor={{ fill: "rgb(14 94 111 / 0.06)" }}
            content={(p: TipProps) =>
              p.active && p.payload?.length ? (
                <TipBox
                  title={dayLabel(String(p.label), true)}
                  rows={[
                    { label: "Net received", value: formatValue(Number(p.payload[0].value ?? 0), "inr") },
                    { label: "Receipts", value: String((p.payload[0].payload as { count: number }).count) },
                  ]}
                />
              ) : null
            }
          />
          <Bar dataKey="net" fill={PRIMARY} radius={[4, 4, 0, 0]} maxBarSize={36} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

/** Ranked horizontal bars: services, doctors, methods, statuses. */
export function RankedBarChart({
  title,
  caption,
  data,
  kind,
  valueLabel,
  countLabel,
  emptyText,
  color = PRIMARY,
}: {
  title: string;
  caption: string;
  data: { label: string; value: number; count?: number }[];
  kind: ValueKind;
  valueLabel: string;
  countLabel?: string;
  emptyText: string;
  color?: string;
}) {
  const height = Math.max(140, data.length * 38 + 40);
  const columns = [{ label: title.replace(/^(Revenue|Appointments) by /i, "").replace(/^\w/, (c) => c.toUpperCase()) }, ...(countLabel ? [{ label: countLabel, align: "right" as const }] : []), { label: valueLabel, align: "right" as const }];
  return (
    <ChartCard
      title={title}
      caption={caption}
      empty={data.every((d) => d.value === 0) ? emptyText : null}
      table={{ columns, rows: data.map((d) => [d.label, ...(countLabel ? [d.count ?? 0] : []), formatValue(d.value, kind)]) }}
    >
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 72, bottom: 16, left: 4 }} barCategoryGap={8}>
          <CartesianGrid horizontal={false} stroke={GRID} />
          <XAxis type="number" tickFormatter={(v: number) => formatValue(v, kind, true)} tick={tick} tickLine={false} axisLine={{ stroke: GRID }} label={axisLabel(valueLabel)} />
          <YAxis type="category" dataKey="label" width={136} tick={{ ...tick, fill: "#3d5761" }} tickLine={false} axisLine={false} interval={0} />
          <Tooltip
            cursor={{ fill: "rgb(14 94 111 / 0.06)" }}
            content={(p: TipProps) =>
              p.active && p.payload?.length ? (
                <TipBox
                  title={String(p.label)}
                  rows={[
                    { label: valueLabel, value: formatValue(Number(p.payload[0].value ?? 0), kind) },
                    ...(countLabel ? [{ label: countLabel, value: String((p.payload[0].payload as { count?: number }).count ?? 0) }] : []),
                  ]}
                />
              ) : null
            }
          />
          <Bar dataKey="value" fill={color} radius={[0, 4, 4, 0]} maxBarSize={22}>
            <LabelList dataKey="value" position="right" formatter={(v: unknown) => formatValue(Number(v), kind, kind === "inr")} style={{ fill: "#0f2a33", fontSize: 12, fontVariantNumeric: "tabular-nums" }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

/** New vs returning patients per bucket (stacked). */
export function PatientFlowChart({ data, unit }: { data: { bucket: string; newPatients: number; returning: number }[]; unit: "day" | "week" }) {
  const empty = data.every((d) => d.newPatients + d.returning === 0);
  const fmt = (b: string) => (unit === "week" ? `Wk of ${dayLabel(b)}` : dayLabel(b));
  return (
    <ChartCard
      title="New vs returning patients"
      caption={`Patients seen per ${unit}. New means this was their first kept appointment.`}
      empty={empty ? "No patients were seen in this period." : null}
      legend={
        <Legend
          items={[
            { label: "New", color: SERIES[0] },
            { label: "Returning", color: SERIES[1] },
          ]}
        />
      }
      table={{
        columns: [{ label: unit === "week" ? "Week of" : "Date" }, { label: "New", align: "right" }, { label: "Returning", align: "right" }],
        rows: data.map((d) => [dayLabel(d.bucket, true), d.newPatients, d.returning]),
      }}
    >
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={data} margin={{ top: 8, right: 12, bottom: 16, left: 4 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="bucket" tickFormatter={fmt} tick={tick} tickLine={false} axisLine={{ stroke: GRID }} minTickGap={20} label={axisLabel(unit === "week" ? "Week (IST)" : "Date (IST)")} />
          <YAxis allowDecimals={false} tick={tick} tickLine={false} axisLine={false} width={40} label={axisLabel("Patients", -90)} />
          <Tooltip
            cursor={{ fill: "rgb(14 94 111 / 0.06)" }}
            content={(p: TipProps) =>
              p.active && p.payload?.length ? (
                <TipBox
                  title={fmt(String(p.label))}
                  rows={[
                    { label: "New", value: String(p.payload[0]?.value ?? 0), color: SERIES[0] },
                    { label: "Returning", value: String(p.payload[1]?.value ?? 0), color: SERIES[1] },
                  ]}
                />
              ) : null
            }
          />
          <Bar dataKey="newPatients" stackId="p" fill={SERIES[0]} stroke="#fff" strokeWidth={1} maxBarSize={36} />
          <Bar dataKey="returning" stackId="p" fill={SERIES[1]} stroke="#fff" strokeWidth={1} radius={[4, 4, 0, 0]} maxBarSize={36} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

/** No-show rate per bucket. */
export function NoShowChart({ data, unit }: { data: { bucket: string; rate: number | null; noShow: number; base: number }[]; unit: "day" | "week" }) {
  const empty = data.every((d) => d.base === 0);
  const fmt = (b: string) => (unit === "week" ? `Wk of ${dayLabel(b)}` : dayLabel(b));
  return (
    <ChartCard
      title="No-show rate"
      caption={`Share of past appointments per ${unit} where the patient didn't come. Gaps are ${unit}s with no appointments.`}
      empty={empty ? "No past appointments in this period yet." : null}
      table={{
        columns: [{ label: unit === "week" ? "Week of" : "Date" }, { label: "No-shows", align: "right" }, { label: "Due to attend", align: "right" }, { label: "Rate", align: "right" }],
        rows: data.map((d) => [dayLabel(d.bucket, true), d.noShow, d.base, formatValue(d.rate, "percent")]),
      }}
    >
      <ResponsiveContainer width="100%" height={240}>
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 16, left: 4 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="bucket" tickFormatter={fmt} tick={tick} tickLine={false} axisLine={{ stroke: GRID }} minTickGap={20} label={axisLabel(unit === "week" ? "Week (IST)" : "Date (IST)")} />
          <YAxis domain={[0, (max: number) => Math.max(0.2, Math.ceil(max * 10) / 10)]} tickFormatter={(v: number) => `${Math.round(v * 100)}%`} tick={tick} tickLine={false} axisLine={false} width={44} label={axisLabel("No-show %", -90)} />
          <Tooltip
            cursor={{ stroke: GRID }}
            content={(p: TipProps) => {
              const row = p.payload?.[0]?.payload as { rate: number | null; noShow: number; base: number } | undefined;
              return p.active && row ? (
                <TipBox
                  title={fmt(String(p.label))}
                  rows={[
                    { label: "Rate", value: formatValue(row.rate, "percent") },
                    { label: "No-shows", value: `${row.noShow} of ${row.base}` },
                  ]}
                />
              ) : null;
            }}
          />
          <Line type="monotone" dataKey="rate" stroke={SERIES[3]} strokeWidth={2} dot={{ r: 3, fill: SERIES[3], stroke: "#fff", strokeWidth: 2 }} activeDot={{ r: 5 }} connectNulls={false} />
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
