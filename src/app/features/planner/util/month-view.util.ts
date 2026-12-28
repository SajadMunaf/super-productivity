import { getDbDateStr } from '../../../util/get-db-date-str';

export interface MonthViewCell {
  dayDate: string;
  dayOfMonth: number;
}

/** Weeks of a month, with `null` for the slots that belong to other months. */
export const getMonthViewWeeks = (
  monthStart: Date,
  firstDayOfWeek: number,
): (MonthViewCell | null)[][] => {
  const year = monthStart.getFullYear();
  const month = monthStart.getMonth();
  const leading = (new Date(year, month, 1).getDay() - firstDayOfWeek + 7) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (MonthViewCell | null)[] = Array.from({ length: leading }, () => null);
  for (let dayOfMonth = 1; dayOfMonth <= daysInMonth; dayOfMonth++) {
    // Midday is never inside a DST gap.
    const dayDate = getDbDateStr(new Date(year, month, dayOfMonth, 12));
    cells.push({ dayDate, dayOfMonth });
  }
  while (cells.length % 7) {
    cells.push(null);
  }
  return Array.from({ length: cells.length / 7 }, (_, i) =>
    cells.slice(i * 7, (i + 1) * 7),
  );
};

const SOME_DONE_MIN = 18;
const SOME_DONE_RANGE = 34;
const ALL_DONE = 80;

/** How strong the green of a day is, in percent. Days without progress stay blank. */
export const getDoneShade = (done: number, total: number): number => {
  if (!total || !done) {
    return 0;
  }
  if (done >= total) {
    return ALL_DONE;
  }
  const extra = (SOME_DONE_RANGE * done) / total;
  return Math.round(SOME_DONE_MIN + extra);
};
