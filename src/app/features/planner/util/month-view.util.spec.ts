import { getDoneShade, getMonthViewWeeks } from './month-view.util';

describe('month-view.util', () => {
  it('should pad the month to whole weeks', () => {
    // 2026-12-01 is a Tuesday
    const weeks = getMonthViewWeeks(new Date(2026, 11, 1), 1);

    expect(weeks.every((week) => week.length === 7)).toBeTrue();
    expect(weeks[0][0]).toBeNull();
    expect(weeks[0][1]).toEqual({ dayDate: '2026-12-01', dayOfMonth: 1 });
    expect(weeks.flat().filter((cell) => !!cell).length).toBe(31);
  });

  it('should respect the first day of the week', () => {
    const weeks = getMonthViewWeeks(new Date(2026, 11, 1), 0);

    expect(weeks[0][2]?.dayDate).toBe('2026-12-01');
  });

  it('should leave days without progress unshaded', () => {
    expect(getDoneShade(0, 0)).toBe(0);
    expect(getDoneShade(0, 3)).toBe(0);
  });

  it('should get greener with more tasks done and stand out when all are', () => {
    expect(getDoneShade(1, 4)).toBeLessThan(getDoneShade(3, 4));
    expect(getDoneShade(99, 100)).toBeLessThan(getDoneShade(4, 4));
  });
});
