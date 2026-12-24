import { getDbDateStr } from '../../../util/get-db-date-str';

/** The `count` days before `today`, oldest first. */
export const getPastDayStrs = (today: Date, count: number): string[] => {
  const cursor = new Date(today);
  // Midday is never inside a DST gap.
  cursor.setHours(12, 0, 0, 0);
  const days: string[] = [];
  for (let i = 0; i < count; i++) {
    cursor.setDate(cursor.getDate() - 1);
    days.unshift(getDbDateStr(cursor));
  }
  return days;
};
