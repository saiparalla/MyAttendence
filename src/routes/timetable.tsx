import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus, Trash2, Pencil, Clock, Check, X } from "lucide-react";

import { useStore } from "@/lib/store";
import { PageHeader } from "@/components/PageHeader";
import { WEEKDAYS, WEEKDAY_NAMES, type Weekday, type ClassSlot } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export const Route = createFileRoute("/timetable")({
  head: () => ({
    meta: [
      { title: "Timetable — Attendly" },
      { name: "description", content: "Manage your weekly class schedule." },
    ],
  }),
  component: TimetablePage,
});

function TimetablePage() {
  const { data, hydrated, addSubject, deleteSubject, addSlot, updateSlot, deleteSlot } = useStore();
  const todayIdx = new Date().getDay();
  const initialDay: Weekday = todayIdx >= 1 && todayIdx <= 6 ? WEEKDAYS[todayIdx - 1] : "Mon";
  const [day, setDay] = useState<Weekday>(initialDay);
  const [editing, setEditing] = useState<ClassSlot | null>(null);
  const [creating, setCreating] = useState(false);

  const slots = useMemo(
    () => data.slots.filter((s) => s.day === day).sort((a, b) => a.start.localeCompare(b.start)),
    [data.slots, day],
  );

  if (!hydrated) return null;

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Timetable"
        subtitle="Set your weekly schedule"
        right={
          <Button
            size="sm"
            onClick={() => setCreating(true)}
            className="rounded-full bg-gradient-primary text-primary-foreground shadow-glow"
          >
            <Plus className="h-4 w-4 mr-1" /> Class
          </Button>
        }
      />

      {/* Day switcher */}
      <div className="sticky top-[92px] z-20 -mx-0 bg-background/90 backdrop-blur-lg border-b border-border/60">
        <div className="flex gap-2 overflow-x-auto px-5 py-3 scrollbar-none">
          {WEEKDAYS.map((d) => {
            const active = d === day;
            const count = data.slots.filter((s) => s.day === d).length;
            return (
              <button
                key={d}
                onClick={() => setDay(d)}
                className={cn(
                  "shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition-colors border",
                  active
                    ? "bg-primary text-primary-foreground border-primary shadow-glow"
                    : "bg-card text-foreground border-border hover:bg-secondary",
                )}
              >
                {d}
                {count > 0 && (
                  <span
                    className={cn(
                      "ml-1.5 text-[10px]",
                      active ? "opacity-80" : "text-muted-foreground",
                    )}
                  >
                    ·{count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="px-5 pt-4">
        <h2 className="text-sm font-medium text-muted-foreground mb-3">{WEEKDAY_NAMES[day]}</h2>

        {slots.length === 0 ? (
          <div className="mt-12 text-center">
            <Clock className="h-10 w-10 text-muted-foreground/50 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No classes on {WEEKDAY_NAMES[day]}</p>
            <Button className="mt-4 rounded-full" onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4 mr-1" /> Add class
            </Button>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {slots.map((slot, i) => {
              const subj = data.subjects.find((s) => s.id === slot.subjectId);
              return (
                <li
                  key={slot.id}
                  className="flex items-center gap-3 rounded-2xl bg-card p-3.5 shadow-card border border-border/60 animate-slide-up"
                  style={{ animationDelay: `${i * 30}ms`, animationFillMode: "backwards" }}
                >
                  <div className="w-16 text-center shrink-0">
                    <div className="text-sm font-bold text-foreground">{slot.start}</div>
                    <div className="text-[10px] text-muted-foreground">to {slot.end}</div>
                  </div>
                  <div
                    className="min-w-0 flex-1 border-l-2 pl-3"
                    style={{ borderColor: subj?.color ?? "var(--primary)" }}
                  >
                    <div className="font-semibold text-foreground truncate">
                      {subj?.name ?? "Unknown"}
                    </div>
                  </div>
                  <button
                    onClick={() => setEditing(slot)}
                    className="p-2 rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
                    aria-label="Edit class"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => {
                      deleteSlot(slot.id);
                      toast("Class removed");
                    }}
                    className="p-2 rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                    aria-label="Delete class"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {/* Subjects manager */}
        <section className="mt-10">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-foreground">Subjects</h2>
            <span className="text-xs text-muted-foreground">{data.subjects.length}</span>
          </div>
          <SubjectsManager />
        </section>
      </div>

      {(creating || editing) && (
        <ClassDialog
          open
          onOpenChange={(v) => {
            if (!v) {
              setCreating(false);
              setEditing(null);
            }
          }}
          slot={editing}
          defaultDay={day}
          subjects={data.subjects}
          onCreateSubject={addSubject}
          onSave={(payload) => {
            if (editing) {
              updateSlot(editing.id, payload);
              toast("Class updated");
            } else {
              addSlot(payload);
              toast("Class added");
            }
            setCreating(false);
            setEditing(null);
          }}
          onDeleteSubject={deleteSubject}
        />
      )}
    </div>
  );
}

function SubjectsManager() {
  const { data, addSubject, updateSubject, deleteSubject } = useStore();
  const [name, setName] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Add subject e.g. DBMS"
          className="rounded-full bg-card"
          onKeyDown={(e) => {
            if (e.key === "Enter" && name.trim()) {
              addSubject(name);
              setName("");
              toast("Subject added");
            }
          }}
        />
        <Button
          onClick={() => {
            if (name.trim()) {
              addSubject(name);
              setName("");
              toast("Subject added");
            }
          }}
          className="rounded-full shrink-0"
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
      {data.subjects.length > 0 && (
        <ul className="space-y-2">
          {data.subjects.map((s) => (
            <li
              key={s.id}
              className="flex items-center gap-3 rounded-xl bg-card border border-border/60 px-3 py-2"
            >
              <span
                className="h-3 w-3 rounded-full shrink-0"
                style={{ backgroundColor: s.color }}
              />
              {editId === s.id ? (
                <>
                  <Input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="h-8 flex-1"
                    autoFocus
                  />
                  <button
                    onClick={() => {
                      updateSubject(s.id, { name: editName.trim() || s.name });
                      setEditId(null);
                    }}
                    className="p-1.5 rounded-full text-success hover:bg-success/10"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setEditId(null)}
                    className="p-1.5 rounded-full text-muted-foreground hover:bg-secondary"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </>
              ) : (
                <>
                  <span className="flex-1 truncate font-medium">{s.name}</span>
                  <button
                    onClick={() => {
                      setEditId(s.id);
                      setEditName(s.name);
                    }}
                    className="p-1.5 rounded-full text-muted-foreground hover:bg-secondary"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      if (
                        confirm(
                          `Delete "${s.name}"? This removes all its classes and attendance history.`,
                        )
                      ) {
                        deleteSubject(s.id);
                        toast("Subject deleted");
                      }
                    }}
                    className="p-1.5 rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ClassDialog({
  open,
  onOpenChange,
  slot,
  defaultDay,
  subjects,
  onCreateSubject,
  onSave,
  onDeleteSubject,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  slot: ClassSlot | null;
  defaultDay: Weekday;
  subjects: { id: string; name: string; color: string }[];
  onCreateSubject: (name: string) => { id: string };
  onDeleteSubject: (id: string) => void;
  onSave: (data: Omit<ClassSlot, "id">) => void;
}) {
  const [subjectId, setSubjectId] = useState<string>(slot?.subjectId ?? subjects[0]?.id ?? "");
  const [day, setDay] = useState<Weekday>(slot?.day ?? defaultDay);
  const [start, setStart] = useState(slot?.start ?? "09:00");
  const [end, setEnd] = useState(slot?.end ?? "10:00");
  const [newSubjectName, setNewSubjectName] = useState("");

  const canSave = subjectId && start && end && start < end;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-3xl max-w-sm">
        <DialogHeader>
          <DialogTitle>{slot ? "Edit class" : "Add class"}</DialogTitle>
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
              <p className="mt-1 text-xs text-muted-foreground">Create a subject below first.</p>
            )}
            <div className="mt-2 flex gap-2">
              <Input
                placeholder="Or add new subject"
                value={newSubjectName}
                onChange={(e) => setNewSubjectName(e.target.value)}
                className="h-9 rounded-xl text-sm"
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="rounded-xl"
                onClick={() => {
                  if (!newSubjectName.trim()) return;
                  const s = onCreateSubject(newSubjectName);
                  setSubjectId(s.id);
                  setNewSubjectName("");
                }}
              >
                Add
              </Button>
            </div>
          </div>

          <div>
            <Label className="text-xs">Day</Label>
            <Select value={day} onValueChange={(v) => setDay(v as Weekday)}>
              <SelectTrigger className="mt-1 rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {WEEKDAYS.map((d) => (
                  <SelectItem key={d} value={d}>
                    {WEEKDAY_NAMES[d]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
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
            onClick={() => onSave({ subjectId, day, start, end })}
            className="rounded-full bg-gradient-primary text-primary-foreground"
          >
            {slot ? "Save changes" : "Add class"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
