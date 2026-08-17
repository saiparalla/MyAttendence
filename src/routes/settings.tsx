import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState, useMemo } from "react";
import { Download, Upload, Trash2, Moon, Sun, Monitor, BarChart3, Bell } from "lucide-react";

import { useStore } from "@/lib/store";
import { overallStats, todayISO } from "@/lib/attendance";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Attendly" },
      { name: "description", content: "Theme, backup and reminders." },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { data, hydrated, exportJson, importJson, reset, setTheme } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [notif, setNotif] = useState<NotificationPermission | "unsupported">(
    typeof window !== "undefined" && "Notification" in window
      ? Notification.permission
      : "unsupported",
  );

  const stats = useMemo(() => overallStats(data), [data]);
  const weekly = useMemo(() => {
    const now = new Date();
    const wStart = new Date(now);
    wStart.setDate(now.getDate() - 7);
    const mStart = new Date(now);
    mStart.setMonth(now.getMonth() - 1);
    const inRange = (iso: string, start: Date) => new Date(iso + "T00:00:00") >= start;
    const w = { c: 0, p: 0 },
      m = { c: 0, p: 0 };
    for (const r of Object.values(data.attendance)) {
      if (r.status === "cancelled") continue;
      if (inRange(r.date, wStart)) {
        w.c++;
        if (r.status === "present") w.p++;
      }
      if (inRange(r.date, mStart)) {
        m.c++;
        if (r.status === "present") m.p++;
      }
    }
    return {
      week: { conducted: w.c, present: w.p, percent: w.c ? (w.p / w.c) * 100 : NaN },
      month: { conducted: m.c, present: m.p, percent: m.c ? (m.p / m.c) * 100 : NaN },
    };
  }, [data]);

  if (!hydrated) return null;

  function doExport() {
    const blob = new Blob([exportJson()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendly-backup-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Backup downloaded");
  }

  function onImportFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      const ok = importJson(String(reader.result));
      if (ok) toast.success("Data imported");
      else toast.error("Invalid backup file");
    };
    reader.readAsText(file);
  }

  async function requestNotif() {
    if (!("Notification" in window)) return;
    const res = await Notification.requestPermission();
    setNotif(res);
    if (res === "granted") {
      new Notification("Attendly reminders on", {
        body: "You'll get a nudge at class start times.",
        icon: "/icon-192.png",
      });
    }
  }

  return (
    <div className="animate-fade-in">
      <PageHeader title="Settings" subtitle="Backup, theme and more" />

      <div className="px-5 pt-4 space-y-5">
        {/* Reports */}
        <Section title="Reports" icon={<BarChart3 className="h-4 w-4" />}>
          <div className="grid grid-cols-3 gap-2">
            <ReportCard
              label="All time"
              percent={stats.percent}
              sub={`${stats.present}/${stats.conducted}`}
            />
            <ReportCard
              label="This month"
              percent={weekly.month.percent}
              sub={`${weekly.month.present}/${weekly.month.conducted}`}
            />
            <ReportCard
              label="Past week"
              percent={weekly.week.percent}
              sub={`${weekly.week.present}/${weekly.week.conducted}`}
            />
          </div>
        </Section>

        {/* Theme */}
        <Section title="Appearance">
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { v: "light", label: "Light", Icon: Sun },
                { v: "dark", label: "Dark", Icon: Moon },
                { v: "system", label: "System", Icon: Monitor },
              ] as const
            ).map(({ v, label, Icon }) => {
              const active = data.theme === v;
              return (
                <button
                  key={v}
                  onClick={() => setTheme(v)}
                  className={cn(
                    "flex flex-col items-center gap-1.5 rounded-2xl border py-3 text-xs font-medium transition-colors",
                    active
                      ? "bg-primary/12 border-primary text-primary"
                      : "bg-card border-border text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              );
            })}
          </div>
        </Section>

        {/* Notifications */}
        <Section title="Reminders" icon={<Bell className="h-4 w-4" />}>
          <Card className="p-4 rounded-2xl">
            <p className="text-sm text-muted-foreground">
              {notif === "granted"
                ? "Class-start reminders are enabled."
                : notif === "denied"
                  ? "Notifications are blocked. Enable them in your browser settings."
                  : notif === "unsupported"
                    ? "Your browser doesn't support notifications."
                    : "Get a nudge at every class start time to mark attendance."}
            </p>
            {notif === "default" && (
              <Button onClick={requestNotif} className="mt-3 rounded-full w-full">
                Enable reminders
              </Button>
            )}
          </Card>
        </Section>

        {/* Backup */}
        <Section title="Backup">
          <div className="space-y-2">
            <Button
              variant="secondary"
              onClick={doExport}
              className="w-full justify-start rounded-2xl h-12"
            >
              <Download className="h-4 w-4 mr-2" /> Export as JSON
            </Button>
            <Button
              variant="secondary"
              onClick={() => fileRef.current?.click()}
              className="w-full justify-start rounded-2xl h-12"
            >
              <Upload className="h-4 w-4 mr-2" /> Import from JSON
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onImportFile(f);
                e.target.value = "";
              }}
            />
          </div>
        </Section>

        {/* Danger */}
        <Section title="Danger zone">
          <Button
            variant="ghost"
            className="w-full justify-start rounded-2xl h-12 text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() => {
              if (confirm("Erase all subjects, timetable and attendance? This can't be undone.")) {
                reset();
                toast("All data cleared");
              }
            }}
          >
            <Trash2 className="h-4 w-4 mr-2" /> Clear all data
          </Button>
        </Section>

        <p className="text-center text-[11px] text-muted-foreground pt-2 pb-4">
          Attendly · Data stored locally on this device
        </p>
      </div>
    </div>
  );
}

function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {icon}
        {title}
      </h2>
      {children}
    </section>
  );
}

function ReportCard({ label, percent, sub }: { label: string; percent: number; sub: string }) {
  const val = Number.isFinite(percent) ? Math.round(percent) : null;
  const color =
    val === null
      ? "text-muted-foreground"
      : val >= 75
        ? "text-success"
        : val >= 60
          ? "text-warning"
          : "text-destructive";
  return (
    <div className="rounded-2xl bg-card border border-border/60 p-3 text-center">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={cn("mt-1 text-xl font-bold", color)}>{val === null ? "—" : `${val}%`}</div>
      <div className="text-[10px] text-muted-foreground">{sub}</div>
    </div>
  );
}
