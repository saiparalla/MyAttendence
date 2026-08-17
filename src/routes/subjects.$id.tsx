import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo } from "react";
import { ArrowLeft, Target, TrendingUp, ShieldCheck, ShieldAlert } from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Tooltip,
  CartesianGrid,
} from "recharts";

import { useStore } from "@/lib/store";
import { statsForSubject, canMiss, classesToReach, trendForSubject } from "@/lib/attendance";
import { PageHeader } from "@/components/PageHeader";
import { PercentRing } from "@/components/PercentRing";

export const Route = createFileRoute("/subjects/$id")({
  head: () => ({
    meta: [
      { title: "Subject stats — Attendly" },
      { name: "description", content: "Detailed attendance stats and predictions." },
    ],
  }),
  component: SubjectPage,
});

function SubjectPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const { data, hydrated } = useStore();
  const subject = data.subjects.find((s) => s.id === id);
  const stats = useMemo(() => statsForSubject(data, id), [data, id]);
  const trend = useMemo(() => trendForSubject(data, id), [data, id]);

  if (!hydrated) return null;

  if (!subject) {
    return (
      <div className="p-8 text-center">
        <p className="text-muted-foreground">Subject not found.</p>
        <Link to="/dashboard" className="mt-4 inline-flex text-sm text-primary underline">
          Back to dashboard
        </Link>
      </div>
    );
  }

  const missable = canMiss(stats.present, stats.conducted, 75);
  const need80 = classesToReach(stats.present, stats.conducted, 80);
  const need85 = classesToReach(stats.present, stats.conducted, 85);
  const need90 = classesToReach(stats.present, stats.conducted, 90);
  const above75 = Number.isFinite(stats.percent) && stats.percent >= 75;

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={subject.name}
        subtitle="Subject statistics"
        right={
          <button
            onClick={() => navigate({ to: "/dashboard" })}
            className="p-2 rounded-full hover:bg-secondary"
            aria-label="Back"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        }
      />

      <div className="px-5 pt-4 space-y-4">
        {/* Percent hero */}
        <div
          className="rounded-3xl p-5 text-primary-foreground shadow-glow"
          style={{
            background: `linear-gradient(135deg, ${subject.color} 0%, oklch(0.5 0.15 260) 100%)`,
          }}
        >
          <div className="flex items-center gap-5">
            <PercentRing percent={stats.percent} size={92} stroke={9} color="white" />
            <div>
              <div className="text-xs uppercase tracking-wider opacity-80">Attendance</div>
              <div className="text-3xl font-bold">
                {Number.isFinite(stats.percent) ? `${stats.percent.toFixed(1)}%` : "—"}
              </div>
              <div className="mt-1 text-xs opacity-85">
                {stats.present}/{stats.conducted} attended
              </div>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
            <MiniStat label="Conducted" value={stats.conducted} />
            <MiniStat label="Attended" value={stats.present} />
            <MiniStat label="Missed" value={stats.absent} />
          </div>
        </div>

        {/* Prediction card */}
        <div className="rounded-3xl bg-card border border-border/60 shadow-card p-5">
          <div className="flex items-center gap-2 mb-3">
            <Target className="h-4 w-4 text-primary" />
            <h2 className="font-semibold text-foreground">Prediction</h2>
          </div>

          {stats.conducted === 0 ? (
            <p className="text-sm text-muted-foreground">
              Mark some attendance to see predictions.
            </p>
          ) : (
            <div className="space-y-3">
              <div
                className={`flex items-start gap-3 rounded-2xl p-3 ${above75 ? "bg-success/10" : "bg-destructive/10"}`}
              >
                {above75 ? (
                  <ShieldCheck className="h-5 w-5 text-success shrink-0 mt-0.5" />
                ) : (
                  <ShieldAlert className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
                )}
                <div className="text-sm">
                  {above75 ? (
                    <>
                      You can safely miss <b>{missable}</b> more{" "}
                      {missable === 1 ? "class" : "classes"} while staying above 75%.
                    </>
                  ) : (
                    <>
                      Below the 75% mark. Attend the next{" "}
                      <b>{classesToReach(stats.present, stats.conducted, 75)}</b> classes to
                      recover.
                    </>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[
                  { t: 80, n: need80 },
                  { t: 85, n: need85 },
                  { t: 90, n: need90 },
                ].map(({ t, n }) => (
                  <div key={t} className="rounded-xl bg-secondary/60 p-3 text-center">
                    <div className="text-[10px] uppercase text-muted-foreground">Reach {t}%</div>
                    <div className="mt-1 text-lg font-bold text-foreground">
                      {n === 0 ? "✓" : n === Infinity ? "—" : `+${n}`}
                    </div>
                    <div className="text-[10px] text-muted-foreground">
                      {n === 0 ? "Already there" : "classes"}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Trend */}
        {trend.length > 1 && (
          <div className="rounded-3xl bg-card border border-border/60 shadow-card p-5">
            <div className="flex items-center gap-2 mb-3">
              <TrendingUp className="h-4 w-4 text-primary" />
              <h2 className="font-semibold text-foreground">Trend</h2>
            </div>
            <div className="h-40 -mx-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trend}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                    tickFormatter={(v) => v.slice(5)}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                    width={28}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--card)",
                      border: "1px solid var(--border)",
                      borderRadius: 12,
                      fontSize: 12,
                    }}
                    formatter={(v: number) => `${v.toFixed(1)}%`}
                  />
                  <Line
                    type="monotone"
                    dataKey="percent"
                    stroke={subject.color}
                    strokeWidth={2.5}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Calendar history */}
        <div className="rounded-3xl bg-card border border-border/60 shadow-card p-5">
          <h2 className="font-semibold text-foreground mb-3">Recent classes</h2>
          <SubjectHistory subjectId={id} />
        </div>
      </div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-white/15 backdrop-blur-sm py-2">
      <div className="text-base font-bold leading-none">{value}</div>
      <div className="mt-1 text-[10px] uppercase tracking-wider opacity-80">{label}</div>
    </div>
  );
}

function SubjectHistory({ subjectId }: { subjectId: string }) {
  const { data } = useStore();
  const slotIds = new Set([
    ...data.slots.filter((s) => s.subjectId === subjectId).map((s) => s.id),
    ...(data.extras ?? []).filter((e) => e.subjectId === subjectId).map((e) => e.id),
  ]);
  const records = Object.values(data.attendance)
    .filter((r) => slotIds.has(r.slotId))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 20);
  if (records.length === 0) return <p className="text-sm text-muted-foreground">No history yet.</p>;
  return (
    <ul className="space-y-1.5">
      {records.map((r) => (
        <li
          key={`${r.date}:${r.slotId}`}
          className="flex items-center justify-between text-sm py-1.5 border-b border-border/40 last:border-0"
        >
          <span className="text-foreground">
            {new Date(r.date + "T00:00:00").toLocaleDateString(undefined, {
              weekday: "short",
              month: "short",
              day: "numeric",
            })}
          </span>
          <span
            className={
              r.status === "present"
                ? "text-success font-medium"
                : r.status === "absent"
                  ? "text-destructive font-medium"
                  : "text-muted-foreground"
            }
          >
            {r.status === "present" ? "Present" : r.status === "absent" ? "Absent" : "Cancelled"}
          </span>
        </li>
      ))}
    </ul>
  );
}
