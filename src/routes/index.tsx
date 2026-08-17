import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, useEffect } from "react";
import {
  CheckCircle2,
  XCircle,
  MinusCircle,
  Sparkles,
  Undo2,
  PartyPopper,
  Calendar,
  Plus,
  Trash2,
  Palmtree,
} from "lucide-react";
import { toast } from "sonner";

import { useStore } from "@/lib/store";
import { slotsForDate, todayISO, weekdayFromDate, getSubject, isHoliday } from "@/lib/attendance";
import { WEEKDAY_NAMES, type AttendanceStatus } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  component: TodayPage,
});

const STATUS_OPTIONS: {
  value: AttendanceStatus;
  label: string;
  short: string;
  icon: typeof CheckCircle2;
  color: string;
}[] = [
  { value: "present", label: "Present", short: "Present", icon: CheckCircle2, color: "success" },
  { value: "absent", label: "Absent", short: "Absent", icon: XCircle, color: "destructive" },
  {
    value: "cancelled",
    label: "Didn't Happen",
    short: "Skipped",
    icon: MinusCircle,
    color: "muted",
  },
];

function parseISO(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function TodayPage() {
  const { data, hydrated, markAttendance, undoLast, addExtraClass, deleteExtraClass, setHoliday } =
    useStore();
  const today = todayISO();
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const dateObj = useMemo(() => parseISO(selectedDate), [selectedDate]);
  const day = useMemo(() => weekdayFromDate(dateObj), [dateObj]);
  const holiday = isHoliday(data, selectedDate);
  const slots = useMemo(() => slotsForDate(data, selectedDate, day), [data, selectedDate, day]);
  const [selection, setSelection] = useState<Record<string, AttendanceStatus | undefined>>({});
  const [addingExtra, setAddingExtra] = useState(false);
  const isToday = selectedDate === today;
  const isPast = selectedDate < today;

  useEffect(() => {
    const init: Record<string, AttendanceStatus> = {};
    for (const s of slots) {
      const rec = data.attendance[`${selectedDate}:${s.id}`];
      if (rec) init[s.id] = rec.status;
    }
    setSelection(init);
  }, [slots, data.attendance, selectedDate]);

  const allSelected = slots.length > 0 && slots.every((s) => selection[s.id]);
  const canUndo = !!data.lastSnapshot;

  function markAll(status: AttendanceStatus) {
    const next: Record<string, AttendanceStatus> = {};
    for (const s of slots) next[s.id] = status;
    setSelection(next);
  }

  function save() {
    const records = slots
      .filter((s) => selection[s.id])
      .map((s) => ({ slotId: s.id, status: selection[s.id]! }));
    if (records.length === 0) return;
    markAttendance(selectedDate, records);
    toast.success("Attendance saved", { description: `${records.length} classes updated.` });
  }

  if (!hydrated) return null;

  const yesterday = (() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return todayISO(d);
  })();

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={isToday ? "Today" : isPast ? "Backfill" : "Upcoming"}
        subtitle={dateObj.toLocaleDateString(undefined, {
          weekday: "long",
          month: "short",
          day: "numeric",
        })}
        right={
          canUndo ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                if (undoLast()) toast("Undone");
              }}
            >
              <Undo2 className="h-4 w-4 mr-1" /> Undo
            </Button>
          ) : undefined
        }
      />

      <div className="px-5 pt-2">
        {/* Date picker */}
        <div className="flex items-center gap-2 mb-4">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="secondary" size="sm" className="rounded-full">
                <Calendar className="h-4 w-4 mr-1" />
                {isToday
                  ? "Today"
                  : selectedDate === yesterday
                    ? "Yesterday"
                    : dateObj.toLocaleDateString(undefined, { month: "short", day: "numeric" })}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-3 rounded-2xl" align="start">
              <div className="space-y-2">
                <Input
                  type="date"
                  value={selectedDate}
                  max={today}
                  onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                  className="rounded-xl"
                />
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 rounded-full"
                    onClick={() => setSelectedDate(yesterday)}
                  >
                    Yesterday
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 rounded-full"
                    onClick={() => setSelectedDate(today)}
                  >
                    Today
                  </Button>
                </div>
              </div>
            </PopoverContent>
          </Popover>
          {!isToday && (
            <span className="text-xs text-muted-foreground">Backfilling past attendance</span>
          )}
          <div className="ml-auto flex items-center gap-2">
            <Button
              size="sm"
              variant={holiday ? "default" : "outline"}
              className="rounded-full"
              onClick={() => {
                setHoliday(selectedDate, !holiday);
                toast(holiday ? "Holiday removed" : "Marked as holiday");
              }}
            >
              <Palmtree className="h-4 w-4 mr-1" /> {holiday ? "Holiday" : "Holiday"}
            </Button>
          </div>
        </div>

        {holiday ? (
          <EmptyState
            icon={<Palmtree className="h-10 w-10 text-primary" />}
            title="Holiday"
            body="No classes counted for this day. Tap Holiday again to undo."
          />
        ) : !day && slots.length === 0 ? (
          <EmptyState
            icon={<PartyPopper className="h-10 w-10 text-primary" />}
            title="No classes"
            body="Sunday is off — add an extra class if one was held."
            action={
              <Button className="rounded-full" onClick={() => setAddingExtra(true)}>
                <Plus className="h-4 w-4 mr-1" /> Add extra class
              </Button>
            }
          />
        ) : slots.length === 0 ? (
          <EmptyState
            icon={<Sparkles className="h-10 w-10 text-primary" />}
            title={`No classes on ${day ? WEEKDAY_NAMES[day] : "this day"}`}
            body="Add your timetable to start tracking one-tap attendance."
            action={
              <Link
                to="/timetable"
                className="inline-flex rounded-full bg-gradient-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-glow"
              >
                Set up timetable
              </Link>
            }
          />
        ) : (
          <>
            <div className="mb-3 flex items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                className="rounded-full"
                onClick={() => markAll("present")}
              >
                <CheckCircle2 className="h-4 w-4 mr-1" /> Mark all present
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="rounded-full"
                onClick={() => setAddingExtra(true)}
              >
                <Plus className="h-4 w-4 mr-1" /> Extra class
              </Button>
              <span className="text-xs text-muted-foreground ml-auto">{slots.length} classes</span>
            </div>

            <ul className="space-y-3">
              {slots.map((slot, i) => {
                const subj = getSubject(data, slot.subjectId);
                const sel = selection[slot.id];
                return (
                  <li
                    key={slot.id}
                    className="rounded-2xl bg-card shadow-card border border-border/60 p-4 animate-slide-up"
                    style={{ animationDelay: `${i * 40}ms`, animationFillMode: "backwards" }}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="h-10 w-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: subj?.color ?? "var(--primary)" }}
                        aria-hidden
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium text-muted-foreground">
                          {slot.start} – {slot.end}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground truncate">
                            {subj?.name ?? "Unknown subject"}
                          </span>
                          {slot.extra && (
                            <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                              Extra
                            </span>
                          )}
                        </div>
                      </div>
                      {slot.extra && (
                        <button
                          onClick={() => {
                            deleteExtraClass(slot.id);
                            toast("Extra class removed");
                          }}
                          className="p-2 rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                          aria-label="Remove extra class"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2">
                      {STATUS_OPTIONS.map((opt) => {
                        const active = sel === opt.value;
                        return (
                          <button
                            key={opt.value}
                            onClick={() =>
                              setSelection((s) => ({
                                ...s,
                                [slot.id]: active ? undefined : opt.value,
                              }))
                            }
                            className={cn(
                              "flex flex-col items-center gap-1 rounded-xl border py-2.5 text-xs font-semibold transition-all",
                              "border-border bg-secondary/40 text-muted-foreground",
                              active &&
                                opt.color === "success" &&
                                "bg-success/15 text-success border-success/40",
                              active &&
                                opt.color === "destructive" &&
                                "bg-destructive/15 text-destructive border-destructive/40",
                              active &&
                                opt.color === "muted" &&
                                "bg-muted text-foreground border-foreground/20",
                            )}
                          >
                            <opt.icon className="h-5 w-5" />
                            {opt.short}
                          </button>
                        );
                      })}
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="sticky bottom-[calc(72px+env(safe-area-inset-bottom))] mt-6 -mx-5 px-5 pb-3 pt-3 bg-gradient-to-t from-background via-background/95 to-transparent">
              <Button
                onClick={save}
                disabled={!Object.values(selection).some(Boolean)}
                className="w-full h-12 rounded-full bg-gradient-primary text-primary-foreground text-base font-semibold shadow-glow"
              >
                {allSelected ? "Save attendance" : "Save selected"}
              </Button>
            </div>
          </>
        )}
      </div>

      {addingExtra && (
        <ExtraClassDialog
          open
          onOpenChange={(v) => {
            if (!v) setAddingExtra(false);
          }}
          subjects={data.subjects}
          onSave={({ subjectId, start, end }) => {
            addExtraClass({ subjectId, start, end, date: selectedDate });
            setAddingExtra(false);
            toast("Extra class added");
          }}
        />
      )}
    </div>
  );
}

function ExtraClassDialog({
  open,
  onOpenChange,
  subjects,
  onSave,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  subjects: { id: string; name: string; color: string }[];
  onSave: (v: { subjectId: string; start: string; end: string }) => void;
}) {
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("10:00");
  const canSave = !!subjectId && start < end;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-3xl max-w-sm">
        <DialogHeader>
          <DialogTitle>Add extra class</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label className="text-xs">Subject</Label>
            {subjects.length > 0 ? (
              <Select value={subjectId} onValueChange={setSubjectId}>
                <SelectTrigger className="mt-1 rounded-xl">
                  <SelectValue placeholder="Choose subject" />
                </SelectTrigger>
                <SelectContent>
                  {subjects.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: s.color }}
                        />
                        {s.name}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <p className="mt-1 text-xs text-muted-foreground">
                Add a subject in Timetable first.
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Start</Label>
              <Input
                type="time"
                value={start}
                onChange={(e) => setStart(e.target.value)}
                className="mt-1 rounded-xl"
              />
            </div>
            <div>
              <Label className="text-xs">End</Label>
              <Input
                type="time"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
                className="mt-1 rounded-xl"
              />
            </div>
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!canSave}
            onClick={() => onSave({ subjectId, start, end })}
            className="rounded-full bg-gradient-primary text-primary-foreground"
          >
            Add class
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mt-16 flex flex-col items-center text-center px-4">
      <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-3xl bg-primary/10">
        {icon}
      </div>
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground max-w-xs">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
