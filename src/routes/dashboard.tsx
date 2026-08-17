import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Search, TrendingUp, TrendingDown, ChevronRight } from "lucide-react";

import { useStore } from "@/lib/store";
import { overallStats, statsForSubject } from "@/lib/attendance";
import { PageHeader } from "@/components/PageHeader";
import { PercentRing } from "@/components/PercentRing";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Attendly" },
      { name: "description", content: "Overall attendance percentage and per-subject stats." },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { data, hydrated } = useStore();
  const [q, setQ] = useState("");
  const overall = useMemo(() => overallStats(data), [data]);
  const subjectStats = useMemo(
    () =>
      data.subjects
        .map((s) => ({ subject: s, stats: statsForSubject(data, s.id) }))
        .filter(({ subject }) => subject.name.toLowerCase().includes(q.trim().toLowerCase())),
    [data, q],
  );

  if (!hydrated) return null;

  return (
    <div className="animate-fade-in">
      <PageHeader title="Dashboard" subtitle="Your attendance at a glance" />

      <div className="px-5 pt-4 space-y-4">
        {/* Overall hero */}
        <div className="relative overflow-hidden rounded-3xl p-5 text-primary-foreground shadow-glow bg-gradient-primary">
          <div className="flex items-center gap-5">
            <PercentRing percent={overall.percent} size={92} stroke={9} color="white" />
            <div>
              <div className="text-xs uppercase tracking-wider opacity-80">Overall attendance</div>
              <div className="text-3xl font-bold leading-tight">
                {Number.isFinite(overall.percent) ? `${overall.percent.toFixed(1)}%` : "—"}
              </div>
              <div className="mt-1 text-xs opacity-85">
                {overall.present} of {overall.conducted} classes attended
              </div>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
            <Stat label="Conducted" value={overall.conducted} />
            <Stat label="Present" value={overall.present} />
            <Stat label="Absent" value={overall.absent} />
          </div>
        </div>

        {/* Search */}
        {data.subjects.length > 3 && (
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search subject"
              className="pl-9 rounded-full bg-card"
            />
          </div>
        )}

        {/* Subject cards */}
        {data.subjects.length === 0 ? (
          <div className="mt-12 text-center">
            <p className="text-sm text-muted-foreground">No subjects yet.</p>
            <Link
              to="/timetable"
              className="mt-3 inline-flex rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
            >
              Add your timetable
            </Link>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {subjectStats.map(({ subject, stats }, i) => (
              <li
                key={subject.id}
                className="animate-slide-up"
                style={{ animationDelay: `${i * 30}ms`, animationFillMode: "backwards" }}
              >
                <Link
                  to="/subjects/$id"
                  params={{ id: subject.id }}
                  className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-card border border-border/60 active:scale-[0.99] transition-transform"
                >
                  <PercentRing percent={stats.percent} size={58} stroke={6} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: subject.color }}
                      />
                      <div className="font-semibold text-foreground truncate">{subject.name}</div>
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {stats.present}P · {stats.absent}A · {stats.conducted} total
                    </div>
                    <div className="mt-2 h-1.5 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Number.isFinite(stats.percent) ? Math.max(0, Math.min(100, stats.percent)) : 0}%`,
                          backgroundColor:
                            stats.percent >= 75
                              ? "var(--success)"
                              : stats.percent >= 60
                                ? "var(--warning)"
                                : "var(--destructive)",
                        }}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    {Number.isFinite(stats.percent) &&
                      (stats.percent >= 75 ? (
                        <TrendingUp className="h-4 w-4 text-success" />
                      ) : (
                        <TrendingDown className="h-4 w-4 text-destructive" />
                      ))}
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-white/15 backdrop-blur-sm py-2">
      <div className="text-base font-bold leading-none">{value}</div>
      <div className="mt-1 text-[10px] uppercase tracking-wider opacity-80">{label}</div>
    </div>
  );
}
