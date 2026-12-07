// Utilitários de data e hora padronizados no fuso America/Maceio (UTC-3)

export const UFS_TIMEZONE = "America/Maceio";
export const UFS_OFFSET = "-03:00";

export const TIME_SLOTS_15M: string[] = (() => {
  const slots: string[] = [];
  for (let hour = 7; hour <= 22; hour++) {
    const maxMin = hour === 22 ? 15 : 45;
    for (let min = 0; min <= maxMin; min += 15) {
      slots.push(`${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}`);
    }
  }
  return slots;
})();

export const AGENDA_HOURS: number[] = Array.from({ length: 16 }, (_, idx) => 7 + idx); // 07..22

const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: UFS_TIMEZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const dateShortFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: UFS_TIMEZONE,
  day: "2-digit",
  month: "2-digit",
});

const timeFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: UFS_TIMEZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const dateTimeFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: UFS_TIMEZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const partsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: UFS_TIMEZONE,
  weekday: "short",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const WEEKDAY_TO_ISODOW: Record<string, number> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
};

const ISODOW_LABELS = ["", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const ISODOW_FULL = [
  "",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
  "Domingo",
];

export interface MaceioParts {
  dateStr: string; // YYYY-MM-DD
  timeStr: string; // HH:mm
  isoDow: number; // 1..7
  hour: number;
  minute: number;
  minutesSinceMidnight: number;
}

export function getMaceioParts(dateOrIso: Date | string): MaceioParts {
  const date = typeof dateOrIso === "string" ? new Date(dateOrIso) : dateOrIso;
  const parts = partsFormatter.formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";

  const year = pick("year");
  const month = pick("month");
  const day = pick("day");
  const hour = Number(pick("hour"));
  const minute = Number(pick("minute"));
  const weekday = pick("weekday");

  return {
    dateStr: `${year}-${month}-${day}`,
    timeStr: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
    isoDow: WEEKDAY_TO_ISODOW[weekday] ?? 1,
    hour,
    minute,
    minutesSinceMidnight: hour * 60 + minute,
  };
}

export function getTodayMaceioDateStr(): string {
  return getMaceioParts(new Date()).dateStr;
}

export function getNextValidDayMaceioDateStr(): string {
  const today = getMaceioParts(new Date());
  if (today.isoDow === 7) {
    return addDaysToDateStr(today.dateStr, 1);
  }
  return today.dateStr;
}

export function buildMaceioIso(dateStr: string, timeStr: string): string {
  const normalizedTime = timeStr.length === 5 ? `${timeStr}:00` : timeStr;
  return `${dateStr}T${normalizedTime}${UFS_OFFSET}`;
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days, 12, 0, 0));
  const yyyy = utc.getUTCFullYear();
  const mm = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(utc.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function getIsoDowFromDateStr(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  const utcDay = new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).getUTCDay();
  return utcDay === 0 ? 7 : utcDay;
}

export function getMondayOfWeek(dateStr: string): string {
  const dow = getIsoDowFromDateStr(dateStr);
  // Se domingo (7), avança para a próxima segunda (+1); senão recua para a segunda da mesma semana
  if (dow === 7) {
    return addDaysToDateStr(dateStr, 1);
  }
  return addDaysToDateStr(dateStr, -(dow - 1));
}

export interface WeekDayInfo {
  dateStr: string;
  isoDow: number;
  shortLabel: string;
  fullLabel: string;
  displayDate: string;
  isToday: boolean;
}

export function getWeekDaysMonToSat(anchorDateStr: string): WeekDayInfo[] {
  const monday = getMondayOfWeek(anchorDateStr);
  const todayStr = getTodayMaceioDateStr();

  return Array.from({ length: 6 }, (_, idx) => {
    const dateStr = addDaysToDateStr(monday, idx);
    const isoDow = idx + 1;
    const [, mm, dd] = dateStr.split("-");
    return {
      dateStr,
      isoDow,
      shortLabel: ISODOW_LABELS[isoDow],
      fullLabel: ISODOW_FULL[isoDow],
      displayDate: `${dd}/${mm}`,
      isToday: dateStr === todayStr,
    };
  });
}

export function parseTimeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function addMinutesToTimeStr(timeStr: string, minutesToAdd: number): string {
  const total = Math.min(22 * 60 + 15, parseTimeToMinutes(timeStr) + minutesToAdd);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function formatDuration(minutes: number): string {
  if (minutes <= 0) return "0 min";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h${String(m).padStart(2, "0")}`;
}

export function formatDateBr(iso: string): string {
  return dateFormatter.format(new Date(iso));
}

export function formatDateShortBr(iso: string): string {
  return dateShortFormatter.format(new Date(iso));
}

export function formatDateStrBr(dateStr: string): string {
  const [yyyy, mm, dd] = dateStr.split("-");
  return `${dd}/${mm}/${yyyy}`;
}

export function formatTimeBr(iso: string): string {
  return timeFormatter.format(new Date(iso));
}

export function formatDateTimeBr(iso: string): string {
  return dateTimeFormatter.format(new Date(iso));
}

export function formatTimeRange(inicioIso: string, fimIso: string): string {
  return `${formatTimeBr(inicioIso)}–${formatTimeBr(fimIso)}`;
}

export function isFutureIso(iso: string): boolean {
  return Date.parse(iso) > Date.now();
}

export function generateRecurrencePreview(
  startDateStr: string,
  semanas: number
): Array<{ semana: number; dateStr: string; label: string }> {
  const count = Math.max(2, Math.min(16, semanas));
  return Array.from({ length: count }, (_, idx) => {
    const dateStr = addDaysToDateStr(startDateStr, idx * 7);
    const dow = getIsoDowFromDateStr(dateStr);
    return {
      semana: idx + 1,
      dateStr,
      label: `${ISODOW_LABELS[dow]}, ${formatDateStrBr(dateStr)}`,
    };
  });
}
