import { SimpleCounter, SimpleCounterType } from '../simple-counter.model';
import { getHabitDayStatus, getMonthCells, tallyStatuses } from './habit-stats.util';

const habit = (partial: Partial<SimpleCounter> = {}): SimpleCounter =>
  ({
    id: 'h',
    title: 'H',
    type: SimpleCounterType.ClickCounter,
    isTrackStreaks: true,
    countOnDay: { ['2026-01-05']: 1 },
    ...partial,
  }) as SimpleCounter;

const TODAY = '2026-01-08';

describe('habit-stats.util', () => {
  it('should tell done, missed, open and not-yet-started days apart', () => {
    const h = habit();
    expect(getHabitDayStatus(h, '2026-01-04', TODAY)).toBe('none');
    expect(getHabitDayStatus(h, '2026-01-05', TODAY)).toBe('done');
    expect(getHabitDayStatus(h, '2026-01-06', TODAY)).toBe('missed');
    expect(getHabitDayStatus(h, TODAY, TODAY)).toBe('open');
    expect(getHabitDayStatus(h, '2026-01-09', TODAY)).toBe('none');
  });

  it('should not count unscheduled weekdays', () => {
    // 2026-01-06 is a Tuesday
    const h = habit({
      streakWeekDays: [false, true, false] as unknown as Record<number, boolean>,
    });
    expect(getHabitDayStatus(h, '2026-01-06', TODAY)).toBe('off');
    expect(tallyStatuses(['done', 'off', 'missed', 'none'])).toEqual({
      done: 1,
      total: 2,
    });
  });

  it('should treat a clean day of an avoid habit as done', () => {
    const h = habit({ streakDirection: 'avoid' });
    expect(getHabitDayStatus(h, '2026-01-05', TODAY)).toBe('missed');
    expect(getHabitDayStatus(h, '2026-01-06', TODAY)).toBe('done');
    expect(getHabitDayStatus(h, TODAY, TODAY)).toBe('open');
  });

  it('should build whole weeks for a month', () => {
    const cells = getMonthCells(new Date(2026, 0, 15), 1);
    expect(cells.length).toBe(35);
    expect(cells[0].dayStr).toBe('2025-12-29');
    expect(cells.filter((c) => c.isInMonth).length).toBe(31);
  });
});
