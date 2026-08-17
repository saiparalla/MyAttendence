import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Filter } from "lucide-react";

import { useStore } from "@/lib/store";
import { attendanceForDay, getSubject, todayISO } from "@/lib/attendance";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AttendanceStatus } from "@/lib/types";

export const Route = createFileRoute("/history")({
  head: () => ({
    meta: [
      { title: "History — Attendly" },
      { name: "description", content: "Calendar view of your daily attendance." },
    ],
  }),
  component: HistoryPage,
});

function HistoryPage() {
  const { data, hydrated } = useStore();
  const [month, setMonth] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d;
  });
  const [selectedDate, setSelectedDate] = useState<string>(todayISO());
  const [filter, setFilter] = useState<"all" | AttendanceStatus>("all");

  const monthDays = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const startPad = first.getDay(); // 0..6, Sun first
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const cells: { date: Date | null; iso: string | null }[] = [];
    for (let i = 0; i < startPad; i++) cells.push({ date: null, iso: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(month.getFullYear(), month.getMonth(), d);
      const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ date, iso });
    }
    return cells;
  }, [month]);

  const dayStats = useMemo(() => {
    const map = new Map<string, { present: number; absent: number; cancelled: number }>();
    for (const r of Object.values(data.attendance)) {
      const s = map.get(r.date) ?? { present: 0, absent: 0, cancelled: 0 };
      s[r.status]++;
      map.set(r.date, s);
    }
    return map;
  }, [data.attendance]);

  const dayRecords = useMemo(() => {
    const recs = attendanceForDay(data, selectedDate);
    return filter === "all" ? recs : recs.filter((r) => r.status === filter);
  }, [data, selectedDate, filter]);

  if (!hydrated) return null;

  const monthLabel = month.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  return (
    <div className="animate-fade-in">
      <PageHeader title="History" subtitle="Tap a day to see details" />

      <div className="px-5 pt-4">
        <div className="rounded-3xl bg-card border border-border/60 shadow-card p-4">
          <div className="flex items-center justify-between mb-3">
            <button
              onClick={() => {
                const d = new Date(month);
                d.setMonth(d.getMonth() - 1);
                setMonth(d);
              }}
              className="p-2 rounded-full hover:bg-secondary"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="font-semibold text-foreground">{monthLabel}</div>
            <button
              onClick={() => {
                const d = new Date(month);
                d.setMonth(d.getMonth() + 1);
                setMonth(d);
              }}
              className="p-2 rounded-full hover:bg-secondary"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-muted-foreground mb-1">
            {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
              <div key={i}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {monthDays.map((cell, i) => {
              if (!cell.date) return <div key={i} />;
              const stats = dayStats.get(cell.iso!);
              const isSelected = cell.iso === selectedDate;
              const isToday = cell.iso === todayISO();
              const dominant = !stats
                ? null
                : stats.absent > 0 && stats.absent >= stats.present
                  ? "absent"
                  : stats.present > 0
                    ? "present"
                    : "cancelled";
              return (
                <button
                  key={i}
                  onClick={() => setSelectedDate(cell.iso!)}
                  className={cn(
                    "aspect-square flex flex-col items-center justify-center rounded-xl text-sm transition-all relative",
                    isSelected
                      ? "bg-primary text-primary-foreground font-bold shadow-glow"
                      : isToday
                        ? "bg-primary/10 text-primary font-semibold"
                        : "hover:bg-secondary text-foreground",
                  )}
                >
                  {cell.date.getDate()}
                  {dominant && (
                    <span
                      className={cn(
                        "absolute bottom-1 h-1 w-1 rounded-full",
                        dominant === "present" && "bg-success",
                        dominant === "absent" && "bg-destructive",
                        dominant === "cancelled" && "bg-muted-foreground",
                        isSelected && "bg-white",
                      )}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected day details */}
        <div className="mt-5 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">
            {new Date(selectedDate + "T00:00:00").toLocaleDateString(undefined, {
              weekday: "long",
              month: "short",
              day: "numeric",
            })}
          </h2>
          <div className="flex items-center gap-2">
            <Filter className="h-3.5 w-3.5 text-muted-foreground" />
            <Select value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
              <SelectTrigger className="h-8 rounded-full text-xs w-[110px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="present">Present</SelectItem>
                <SelectItem value="absent">Absent</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {(data.holidays ?? []).includes(selectedDate) && (
          <p className="mt-3 rounded-2xl bg-primary/10 px-4 py-3 text-center text-sm font-medium text-primary">
            Holiday
          </p>
        )}

        {dayRecords.length === 0 ? (
          <p className="mt-6 text-center text-sm text-muted-foreground">No attendance recorded.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {dayRecords.map((r) => {
              const slot =
                data.slots.find((s) => s.id === r.slotId) ??
                (data.extras ?? []).find((e) => e.id === r.slotId);
              const subj = slot ? getSubject(data, slot.subjectId) : null;
              return (
                <li
                  key={`${r.date}:${r.slotId}`}
                  className="flex items-center gap-3 rounded-2xl bg-card border border-border/60 p-3"
                >
                  <span
                    className="h-8 w-1 rounded-full shrink-0"
                    style={{ backgroundColor: subj?.color ?? "var(--muted)" }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-foreground truncate">
                      {subj?.name ?? "Unknown"}
                    </div>
                    {slot && (
                      <div className="text-xs text-muted-foreground">
                        {slot.start} – {slot.end}
                      </div>
                    )}
                  </div>
                  <StatusBadge status={r.status} />
                </li>
              );
            })}
          </ul>
        )}

        <div className="mt-6 flex justify-center">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
              setSelectedDate(todayISO());
            }}
          >
            Jump to today
          </Button>
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: AttendanceStatus }) {
  const map = {
    present: { label: "Present", cls: "bg-success/15 text-success" },
    absent: { label: "Absent", cls: "bg-destructive/15 text-destructive" },
    cancelled: { label: "Cancelled", cls: "bg-muted text-muted-foreground" },
  } as const;
  const s = map[status];
  return (
    <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold", s.cls)}>
      {s.label}
    </span>
  );
}
