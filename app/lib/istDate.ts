/**
 * Indian (IST, Asia/Kolkata) calendar-date helpers.
 * Use these instead of `new Date().toISOString().split("T")[0]`, which
 * returns the UTC date (yesterday between 00:00 and 05:30 IST).
 */
const IST = "Asia/Kolkata";

/** "YYYY-MM-DD" of the given instant in IST (default: now) */
export const toISTDateString = (d: Date | string | number = new Date()): string => {
  const date = d instanceof Date ? d : new Date(d);
  if (isNaN(date.getTime())) return "";
  // en-CA formats as YYYY-MM-DD
  return date.toLocaleDateString("en-CA", { timeZone: IST });
};

/** Today's date in IST as "YYYY-MM-DD" */
export const todayIST = (): string => toISTDateString(new Date());

/** IST date "YYYY-MM-DD" n days before today */
export const istDaysAgo = (n: number): string => {
  const [y, m, d] = todayIST().split("-").map(Number);
  const base = new Date(Date.UTC(y, m - 1, d - n));
  return base.toISOString().split("T")[0];
};
