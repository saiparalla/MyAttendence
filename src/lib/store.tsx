import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  DEFAULT_DATA,
  type AppData,
  type AttendanceRecord,
  type AttendanceStatus,
  type ClassSlot,
  type ExtraClass,
  type Subject,
  SUBJECT_COLORS,
} from "./types";

const STORAGE_KEY = "attendance-app-v1";

function loadData(): AppData {
  if (typeof window === "undefined") return DEFAULT_DATA;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_DATA;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_DATA, ...parsed };
  } catch {
    return DEFAULT_DATA;
  }
}

function saveData(data: AppData) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

interface StoreContext {
  data: AppData;
  hydrated: boolean;
  setData: (updater: (d: AppData) => AppData) => void;
  addSubject: (name: string) => Subject;
  updateSubject: (id: string, patch: Partial<Subject>) => void;
  deleteSubject: (id: string) => void;
  addSlot: (slot: Omit<ClassSlot, "id">) => void;
  updateSlot: (id: string, patch: Partial<ClassSlot>) => void;
  deleteSlot: (id: string) => void;
  addExtraClass: (extra: Omit<ExtraClass, "id">) => void;
  deleteExtraClass: (id: string) => void;
  setHoliday: (date: string, isHoliday: boolean) => void;
  markAttendance: (date: string, records: { slotId: string; status: AttendanceStatus }[]) => void;
  undoLast: () => boolean;
  setTheme: (theme: AppData["theme"]) => void;
  exportJson: () => string;
  importJson: (json: string) => boolean;
  reset: () => void;
}

const Ctx = createContext<StoreContext | null>(null);

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setDataState] = useState<AppData>(DEFAULT_DATA);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setDataState(loadData());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveData(data);
  }, [data, hydrated]);

  // Theme handling
  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    const apply = () => {
      const preferDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      const isDark = data.theme === "dark" || (data.theme === "system" && preferDark);
      root.classList.toggle("dark", isDark);
    };
    apply();
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [data.theme, hydrated]);

  const setData = useCallback((updater: (d: AppData) => AppData) => {
    setDataState((d) => updater(d));
  }, []);

  const addSubject = useCallback((name: string): Subject => {
    const subject: Subject = {
      id: uid(),
      name: name.trim(),
      color: SUBJECT_COLORS[Math.floor(Math.random() * SUBJECT_COLORS.length)],
    };
    setDataState((d) => ({ ...d, subjects: [...d.subjects, subject] }));
    return subject;
  }, []);

  const updateSubject = useCallback((id: string, patch: Partial<Subject>) => {
    setDataState((d) => ({
      ...d,
      subjects: d.subjects.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  }, []);

  const deleteSubject = useCallback((id: string) => {
    setDataState((d) => {
      const slotIds = new Set([
        ...d.slots.filter((s) => s.subjectId === id).map((s) => s.id),
        ...(d.extras ?? []).filter((e) => e.subjectId === id).map((e) => e.id),
      ]);
      const attendance = Object.fromEntries(
        Object.entries(d.attendance).filter(([, r]) => !slotIds.has(r.slotId)),
      );
      return {
        ...d,
        subjects: d.subjects.filter((s) => s.id !== id),
        slots: d.slots.filter((s) => s.subjectId !== id),
        extras: (d.extras ?? []).filter((e) => e.subjectId !== id),
        attendance,
      };
    });
  }, []);

  const addSlot = useCallback((slot: Omit<ClassSlot, "id">) => {
    setDataState((d) => ({ ...d, slots: [...d.slots, { ...slot, id: uid() }] }));
  }, []);

  const updateSlot = useCallback((id: string, patch: Partial<ClassSlot>) => {
    setDataState((d) => ({
      ...d,
      slots: d.slots.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  }, []);

  const deleteSlot = useCallback((id: string) => {
    setDataState((d) => {
      const attendance = Object.fromEntries(
        Object.entries(d.attendance).filter(([, r]) => r.slotId !== id),
      );
      return { ...d, slots: d.slots.filter((s) => s.id !== id), attendance };
    });
  }, []);

  const addExtraClass = useCallback((extra: Omit<ExtraClass, "id">) => {
    setDataState((d) => ({ ...d, extras: [...(d.extras ?? []), { ...extra, id: uid() }] }));
  }, []);

  const deleteExtraClass = useCallback((id: string) => {
    setDataState((d) => {
      const attendance = Object.fromEntries(
        Object.entries(d.attendance).filter(([, r]) => r.slotId !== id),
      );
      return { ...d, extras: (d.extras ?? []).filter((e) => e.id !== id), attendance };
    });
  }, []);

  const setHoliday = useCallback((date: string, holiday: boolean) => {
    setDataState((d) => {
      const holidays = new Set(d.holidays ?? []);
      if (holiday) holidays.add(date);
      else holidays.delete(date);
      // Marking a holiday clears any attendance recorded for that date
      const attendance = holiday
        ? Object.fromEntries(Object.entries(d.attendance).filter(([, r]) => r.date !== date))
        : d.attendance;
      return { ...d, holidays: [...holidays], attendance };
    });
  }, []);

  const markAttendance = useCallback(
    (date: string, records: { slotId: string; status: AttendanceStatus }[]) => {
      setDataState((d) => {
        const prev: Record<string, AttendanceRecord | undefined> = {};
        const next = { ...d.attendance };
        for (const { slotId, status } of records) {
          const key = `${date}:${slotId}`;
          prev[key] = d.attendance[key];
          next[key] = { date, slotId, status };
        }
        return { ...d, attendance: next, lastSnapshot: { date, prev } };
      });
    },
    [],
  );

  const undoLast = useCallback((): boolean => {
    let ok = false;
    setDataState((d) => {
      if (!d.lastSnapshot) return d;
      ok = true;
      const next = { ...d.attendance };
      for (const [key, val] of Object.entries(d.lastSnapshot.prev)) {
        if (val === undefined) delete next[key];
        else next[key] = val;
      }
      return { ...d, attendance: next, lastSnapshot: undefined };
    });
    return ok;
  }, []);

  const setTheme = useCallback((theme: AppData["theme"]) => {
    setDataState((d) => ({ ...d, theme }));
  }, []);

  const exportJson = useCallback(() => JSON.stringify(data, null, 2), [data]);

  const importJson = useCallback((json: string): boolean => {
    try {
      const parsed = JSON.parse(json);
      if (!parsed || typeof parsed !== "object" || !("subjects" in parsed)) return false;
      setDataState({ ...DEFAULT_DATA, ...parsed });
      return true;
    } catch {
      return false;
    }
  }, []);

  const reset = useCallback(() => setDataState(DEFAULT_DATA), []);

  const value = useMemo<StoreContext>(
    () => ({
      data,
      hydrated,
      setData,
      addSubject,
      updateSubject,
      deleteSubject,
      addSlot,
      updateSlot,
      deleteSlot,
      addExtraClass,
      deleteExtraClass,
      setHoliday,
      markAttendance,
      undoLast,
      setTheme,
      exportJson,
      importJson,
      reset,
    }),
    [
      data,
      hydrated,
      setData,
      addSubject,
      updateSubject,
      deleteSubject,
      addSlot,
      updateSlot,
      deleteSlot,
      addExtraClass,
      deleteExtraClass,
      setHoliday,
      markAttendance,
      undoLast,
      setTheme,
      exportJson,
      importJson,
      reset,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
