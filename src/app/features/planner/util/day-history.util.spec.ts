import { Task } from '../../tasks/task.model';
import { buildDayIndex, getDayEntries } from './day-history.util';
import { getDbDateStr } from '../../../util/get-db-date-str';

const toDayStr = (ts: number): string => getDbDateStr(ts);
const noon = (day: string): number => new Date(`${day}T12:00:00`).getTime();

const task = (id: string, partial: Partial<Task> = {}): Task =>
  ({
    id,
    isDone: false,
    subTaskIds: [],
    timeSpentOnDay: {},
    ...partial,
  }) as Task;

const entriesFor = (day: string, tasks: Task[]): [string, boolean][] =>
  getDayEntries(day, [buildDayIndex(tasks, toDayStr)], toDayStr).map((e) => [
    e.task.id,
    e.isDoneByDay,
  ]);

describe('day-history.util', () => {
  it('should count planned tasks and mark those done by that day', () => {
    const tasks = [
      task('open', { dueDay: '2026-01-05' }),
      task('done', { dueDay: '2026-01-05', isDone: true, doneOn: noon('2026-01-05') }),
    ];
    expect(entriesFor('2026-01-05', tasks)).toEqual([
      ['open', false],
      ['done', true],
    ]);
  });

  it('should not count a later completion as done on the planned day', () => {
    const tasks = [
      task('late', { dueDay: '2026-01-05', isDone: true, doneOn: noon('2026-01-07') }),
    ];
    expect(entriesFor('2026-01-05', tasks)).toEqual([['late', false]]);
    expect(entriesFor('2026-01-07', tasks)).toEqual([['late', true]]);
  });

  it('should include tasks only tracked on the day', () => {
    const tasks = [task('tracked', { timeSpentOnDay: { ['2026-01-05']: 1000 } })];
    expect(entriesFor('2026-01-05', tasks)).toEqual([['tracked', false]]);
  });

  it('should count a parent once when it is planned for the day', () => {
    const tasks = [
      task('parent', { dueDay: '2026-01-05', subTaskIds: ['sub'] }),
      task('sub', {
        parentId: 'parent',
        timeSpentOnDay: { ['2026-01-05']: 1000 },
      }),
    ];
    expect(entriesFor('2026-01-05', tasks)).toEqual([['parent', false]]);
  });
});
