import { getDbDateStr } from '../../../util/get-db-date-str';
import {
  getAvoidDayCleanCheck,
  getAvoidStartDayStr,
  isAvoidHabit,
} from '../get-simple-counter-streak-duration';
import { SimpleCounter } from '../simple-counter.model';

/**
 * `off`: not scheduled on that weekday. `open`: today, not met yet.
 * `none`: in the future or before the habit's first record.
 */
export type HabitDayStatus = 'done' | 'missed' | 'open' | 'off' | 'none';

export const isHabitScheduled = (counter: SimpleCounter, dayStr: string): boolean => {
  if (
    !counter.isTrackStreaks ||
    counter.streakMode === 'weekly-frequency' ||
    !counter.streakWeekDays
  ) {
    return true;
  }
  return !!counter.streakWeekDays[new Date(`${dayStr}T12:00:00`).getDay()];
};

export const getHabitDayStatus = (
  counter: SimpleCounter,
  dayStr: string,
  todayStr: string,
): HabitDayStatus => {
  if (dayStr > todayStr) {
    return 'none';
  }
  const countOnDay = counter.countOnDay || {};
  const value = countOnDay[dayStr] || 0;
  const startStr = getAvoidStartDayStr(countOnDay);
  const isBeforeStart = dayStr < todayStr && (!startStr || dayStr < startStr);

  if (isAvoidHabit(counter)) {
    if (isBeforeStart) return 'none';
    if (!isHabitScheduled(counter, dayStr)) return 'off';
    if (getAvoidDayCleanCheck(counter, todayStr)(dayStr)) return 'done';
    return value >= (counter.streakMinValue || 1) ? 'missed' : 'open';
  }

  if (value >= (counter.streakMinValue || 1)) return 'done';
  if (isBeforeStart) return 'none';
  if (!isHabitScheduled(counter, dayStr)) return 'off';
  return dayStr === todayStr ? 'open' : 'missed';
};

export interface HabitTally {
  done: number;
  total: number;
}

/** Done out of the days (or habits) that counted. */
export const tallyStatuses = (statuses: readonly HabitDayStatus[]): HabitTally => {
  const counted = statuses.filter((s) => s === 'done' || s === 'missed' || s === 'open');
  return { done: counted.filter((s) => s === 'done').length, total: counted.length };
};

export interface MonthCell {
  dayStr: string;
  dayNr: number;
  isInMonth: boolean;
}

/** Whole weeks covering the month, starting on `firstDayOfWeek` (0 = Sunday). */
export const getMonthCells = (month: Date, firstDayOfWeek: number): MonthCell[] => {
  const year = month.getFullYear();
  const monthNr = month.getMonth();
  const first = new Date(year, monthNr, 1, 12);
  const lead = (first.getDay() - firstDayOfWeek + 7) % 7;
  const daysInMonth = new Date(year, monthNr + 1, 0, 12).getDate();
  const cellCount = Math.ceil((lead + daysInMonth) / 7) * 7;
  return Array.from({ length: cellCount }, (_, i) => {
    const d = new Date(year, monthNr, 1 - lead + i, 12);
    return {
      dayStr: getDbDateStr(d),
      dayNr: d.getDate(),
      isInMonth: d.getMonth() === monthNr,
    };
  });
};
