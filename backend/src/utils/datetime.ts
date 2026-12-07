export const UFS_TIMEZONE = "America/Maceio";

const ISO_DATETIME_WITH_TZ_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,6}))?)?(Z|([+-])(\d{2}):(\d{2}))$/;

const WEEKDAY_TO_ISODOW: Record<string, number> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
};

const maceioFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: UFS_TIMEZONE,
  weekday: "short",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

export interface LocalDateTimeParts {
  dateKey: string;
  isoDow: number;
  hour: number;
  minute: number;
  second: number;
  msSinceMidnight: number;
}

export function isValidIsoDateTime(value: string): boolean {
  const match = ISO_DATETIME_WITH_TZ_REGEX.exec(value);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] ? Number(match[6]) : 0;

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  if (hour > 23 || minute > 59 || second > 59) {
    return false;
  }

  // Impede rollover silencioso do V8 (ex.: 2027-02-31 -> 2027-03-03)
  const calendarCheck = new Date(Date.UTC(year, month - 1, day));
  if (
    calendarCheck.getUTCFullYear() !== year ||
    calendarCheck.getUTCMonth() + 1 !== month ||
    calendarCheck.getUTCDate() !== day
  ) {
    return false;
  }

  if (match[8] !== "Z") {
    const tzHour = Number(match[10]);
    const tzMinute = Number(match[11]);
    if (tzHour > 23 || tzMinute > 59) {
      return false;
    }
  }

  return !Number.isNaN(Date.parse(value));
}

export function getMaceioParts(isoString: string): LocalDateTimeParts {
  const date = new Date(isoString);
  const parts = maceioFormatter.formatToParts(date);

  const pick = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? "";

  const year = pick("year");
  const month = pick("month");
  const day = pick("day");
  const weekday = pick("weekday");
  const hour = Number(pick("hour"));
  const minute = Number(pick("minute"));
  const second = Number(pick("second"));
  const ms = date.getUTCMilliseconds();

  return {
    dateKey: `${year}-${month}-${day}`,
    isoDow: WEEKDAY_TO_ISODOW[weekday] ?? 7,
    hour,
    minute,
    second,
    msSinceMidnight: (hour * 3600 + minute * 60 + second) * 1000 + ms,
  };
}

export const MIN_DURATION_MINUTES = 45;
export const MAX_DURATION_MINUTES = 180;
const WINDOW_START_MS = 7 * 3600 * 1000; // 07:00:00.000
const WINDOW_END_MS = (22 * 3600 + 15 * 60) * 1000; // 22:15:00.000

export interface PeriodValidationResult {
  valid: boolean;
  message?: string;
}

export function validateReservationPeriod(
  inicioIso: string,
  fimIso: string,
  options: { requireFuture?: boolean } = {}
): PeriodValidationResult {
  if (!isValidIsoDateTime(inicioIso) || !isValidIsoDateTime(fimIso)) {
    return { valid: false, message: "Datas de início ou fim inválidas." };
  }

  const inicioMs = Date.parse(inicioIso);
  const fimMs = Date.parse(fimIso);

  if (inicioMs >= fimMs) {
    return {
      valid: false,
      message: "O horário de início deve ser anterior ao horário de término.",
    };
  }

  if (options.requireFuture && inicioMs <= Date.now()) {
    return {
      valid: false,
      message: "Não é permitido criar ou reagendar reservas com início no passado.",
    };
  }

  const durationMinutes = (fimMs - inicioMs) / 60_000;
  if (durationMinutes < MIN_DURATION_MINUTES || durationMinutes > MAX_DURATION_MINUTES) {
    return {
      valid: false,
      message: "A duração da reserva deve ser de no mínimo 45 minutos e no máximo 3 horas.",
    };
  }

  const inicioLocal = getMaceioParts(inicioIso);
  const fimLocal = getMaceioParts(fimIso);

  if (inicioLocal.dateKey !== fimLocal.dateKey) {
    return {
      valid: false,
      message:
        "A reserva deve começar e terminar no mesmo dia civil (fuso America/Maceio).",
    };
  }

  if (inicioLocal.isoDow < 1 || inicioLocal.isoDow > 6) {
    return {
      valid: false,
      message:
        "Reservas são permitidas apenas de segunda a sábado (domingos são bloqueados pela janela da UFS).",
    };
  }

  if (
    inicioLocal.msSinceMidnight < WINDOW_START_MS ||
    fimLocal.msSinceMidnight > WINDOW_END_MS
  ) {
    return {
      valid: false,
      message:
        "Horário fora da janela oficial da UFS (07:00 às 22:15 no fuso America/Maceio).",
    };
  }

  return { valid: true };
}
