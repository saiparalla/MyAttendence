import type { AppData, AttendanceRecord, ClassSlot, Subject, Weekday } from "./types";
import { WEEKDAYS } from "./types";

export function todayISO(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function weekdayFromDate(d = new Date()): Weekday | null {
  const idx = d.getDay(); // 0 Sun ... 6 Sat
  if (idx === 0) return null; // Sunday off
  return WEEKDAYS[idx - 1];
}

export function slotsForDay(data: AppData, day: Weekday): ClassSlot[] {
  return data.slots.filter((s) => s.day === day).sort((a, b) => a.start.localeCompare(b.start));
}

export type DaySlot = { id: string; subjectId: string; start: string; end: string; extra: boolean };

export function isHoliday(data: AppData, date: string): boolean {
  return (data.holidays ?? []).includes(date);
}

/** All classes on a specific date: weekly timetable + one-off extras. Empty on holidays. */
export function slotsForDate(data: AppData, date: string, day: Weekday | null): DaySlot[] {
  if (isHoliday(data, date)) return [];
  const base: DaySlot[] = day
    ? slotsForDay(data, day).map((s) => ({
        id: s.id,
        subjectId: s.subjectId,
        start: s.start,
        end: s.end,
        extra: false,
      }))
    : [];
  const extras: DaySlot[] = (data.extras ?? [])
    .filter((e) => e.date === date)
    .map((e) => ({ id: e.id, subjectId: e.subjectId, start: e.start, end: e.end, extra: true }));
  return [...base, ...extras].sort((a, b) => a.start.localeCompare(b.start));
}

export function getSubject(data: AppData, id: string): Subject | undefined {
  return data.subjects.find((s) => s.id === id);
}

/** Resolve which subject a stored attendance slotId belongs to (timetable slot or extra class). */
export function subjectIdForSlot(data: AppData, slotId: string): string | undefined {
  return (
    data.slots.find((s) => s.id === slotId)?.subjectId ??
    (data.extras ?? []).find((e) => e.id === slotId)?.subjectId
  );
}

function slotIdsForSubject(data: AppData, subjectId: string): Set<string> {
  return new Set([
    ...data.slots.filter((s) => s.subjectId === subjectId).map((s) => s.id),
    ...(data.extras ?? []).filter((e) => e.subjectId === subjectId).map((e) => e.id),
  ]);
}

export interface SubjectStats {
  subjectId: string;
  conducted: number;
  present: number;
  absent: number;
  percent: number; // 0..100, or NaN if conducted=0
}

export function statsForSubject(data: AppData, subjectId: string): SubjectStats {
  const slotIds = slotIdsForSubject(data, subjectId);
  let conducted = 0,
    present = 0,
    absent = 0;
  for (const r of Object.values(data.attendance)) {
    if (!slotIds.has(r.slotId)) continue;
    if (r.status === "cancelled") continue;
    conducted++;
    if (r.status === "present") present++;
    else if (r.status === "absent") absent++;
  }
  const percent = conducted === 0 ? NaN : (present / conducted) * 100;
  return { subjectId, conducted, present, absent, percent };
}

export function overallStats(data: AppData) {
  let conducted = 0,
    present = 0,
    absent = 0;
  for (const r of Object.values(data.attendance)) {
    if (r.status === "cancelled") continue;
    conducted++;
    if (r.status === "present") present++;
    else if (r.status === "absent") absent++;
  }
  const percent = conducted === 0 ? NaN : (present / conducted) * 100;
  return { conducted, present, absent, percent };
}

/** How many more classes user can miss while staying >= target% */
export function canMiss(present: number, conducted: number, target = 75): number {
  // (present) / (conducted + x) >= target/100
  // present * 100 >= target * (conducted + x)
  // x <= (present * 100 / target) - conducted
  if (present === 0) return 0;
  const x = Math.floor((present * 100) / target - conducted);
  return Math.max(0, x);
}

/** How many consecutive present classes needed to reach target% */
export function classesToReach(present: number, conducted: number, target: number): number {
  const p = conducted === 0 ? 0 : (present / conducted) * 100;
  if (p >= target) return 0;
  // (present + x) / (conducted + x) >= target/100
  // 100*(present+x) >= target*(conducted+x)
  // x*(100-target) >= target*conducted - 100*present
  // x >= (target*conducted - 100*present) / (100 - target)
  if (target >= 100) return Infinity;
  const x = Math.ceil((target * conducted - 100 * present) / (100 - target));
  return Math.max(0, x);
}

export function attendanceForDay(data: AppData, date: string): AttendanceRecord[] {
  return Object.values(data.attendance).filter((r) => r.date === date);
}

export function trendForSubject(data: AppData, subjectId: string, days = 30) {
  const slotIds = slotIdsForSubject(data, subjectId);
  const map = new Map<string, { conducted: number; present: number }>();
  for (const r of Object.values(data.attendance)) {
    if (!slotIds.has(r.slotId)) continue;
    if (r.status === "cancelled") continue;
    const cur = map.get(r.date) ?? { conducted: 0, present: 0 };
    cur.conducted++;
    if (r.status === "present") cur.present++;
    map.set(r.date, cur);
  }
  const sorted = [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  let cConducted = 0,
    cPresent = 0;
  const points = sorted.map(([date, v]) => {
    cConducted += v.conducted;
    cPresent += v.present;
    return { date, percent: (cPresent / cConducted) * 100 };
  });
  return points.slice(-days);
}
