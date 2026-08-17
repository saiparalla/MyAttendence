export type Weekday = "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat";
export const WEEKDAYS: Weekday[] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const WEEKDAY_NAMES: Record<Weekday, string> = {
  Mon: "Monday",
  Tue: "Tuesday",
  Wed: "Wednesday",
  Thu: "Thursday",
  Fri: "Friday",
  Sat: "Saturday",
};

export interface Subject {
  id: string;
  name: string;
  color: string;
}

export interface ClassSlot {
  id: string;
  subjectId: string;
  day: Weekday;
  start: string; // "HH:MM"
  end: string; // "HH:MM"
}

/** A one-off class added for a specific date (not part of the weekly timetable) */
export interface ExtraClass {
  id: string;
  subjectId: string;
  date: string; // YYYY-MM-DD
  start: string;
  end: string;
}

export type AttendanceStatus = "present" | "absent" | "cancelled";

export interface AttendanceRecord {
  // key: date (YYYY-MM-DD) + slotId
  date: string;
  slotId: string;
  status: AttendanceStatus;
}

export interface AppData {
  version: 1;
  subjects: Subject[];
  slots: ClassSlot[];
  extras: ExtraClass[];
  holidays: string[]; // YYYY-MM-DD dates with no classes
  attendance: Record<string, AttendanceRecord>; // `${date}:${slotId}`
  theme: "light" | "dark" | "system";
  lastSnapshot?: {
    date: string;
    prev: Record<string, AttendanceRecord | undefined>;
  };
}

export const DEFAULT_DATA: AppData = {
  version: 1,
  subjects: [],
  slots: [],
  extras: [],
  holidays: [],
  attendance: {},
  theme: "system",
};

export const SUBJECT_COLORS = [
  "oklch(0.65 0.19 275)",
  "oklch(0.7 0.16 190)",
  "oklch(0.7 0.17 145)",
  "oklch(0.72 0.17 55)",
  "oklch(0.65 0.22 25)",
  "oklch(0.68 0.2 320)",
  "oklch(0.7 0.15 100)",
  "oklch(0.62 0.18 240)",
];
