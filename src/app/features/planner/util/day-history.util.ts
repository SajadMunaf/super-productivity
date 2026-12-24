import { Task } from '../../tasks/task.model';

export interface DayTaskEntry {
  task: Task;
  /** Completed on this day or before it. */
  isDoneByDay: boolean;
  timeSpent: number;
}

export interface DayIndexItem {
  task: Task;
  /** Planned for or completed on the day, as opposed to only tracked on it. */
  isDirect: boolean;
}

export type DayIndex = Map<string, Map<string, DayIndexItem>>;

/**
 * Groups tasks by every day they belong to: the day they are planned for, the day
 * they were completed on and the days time was tracked on them.
 */
export const buildDayIndex = (
  tasks: readonly Task[],
  toDayStr: (ts: number) => string,
): DayIndex => {
  const index: DayIndex = new Map();
  const add = (day: string, task: Task, isDirect: boolean): void => {
    let items = index.get(day);
    if (!items) {
      items = new Map();
      index.set(day, items);
    }
    items.set(task.id, { task, isDirect: isDirect || !!items.get(task.id)?.isDirect });
  };

  for (const task of tasks) {
    if (task.dueWithTime) {
      add(toDayStr(task.dueWithTime), task, true);
    } else if (task.dueDay) {
      add(task.dueDay, task, true);
    }
    if (task.isDone && task.doneOn) {
      add(toDayStr(task.doneOn), task, true);
    }
    // A parent's tracked time is the sum of its sub tasks, so only leaves count.
    if (!task.subTaskIds?.length) {
      for (const [day, ms] of Object.entries(task.timeSpentOnDay || {})) {
        if (ms > 0) {
          add(day, task, false);
        }
      }
    }
  }
  return index;
};

/**
 * The tasks of one day. Later indexes win for the same task id. A sub task is left
 * out when its parent is planned or completed on the same day, so work counts once.
 */
export const getDayEntries = (
  day: string,
  indexes: readonly DayIndex[],
  toDayStr: (ts: number) => string,
): DayTaskEntry[] => {
  const merged = new Map<string, DayIndexItem>();
  for (const index of indexes) {
    index.get(day)?.forEach((item, id) => merged.set(id, item));
  }
  return [...merged.values()]
    .filter(({ task }) => !(task.parentId && merged.get(task.parentId)?.isDirect))
    .filter(({ task, isDirect }) => {
      // Tracked-only parents are already represented by their sub tasks.
      return isDirect || !task.subTaskIds?.length;
    })
    .map(({ task }) => ({
      task,
      isDoneByDay: task.isDone && (!task.doneOn || toDayStr(task.doneOn) <= day),
      timeSpent: task.timeSpentOnDay?.[day] || 0,
    }))
    .sort((a, b) => Number(a.isDoneByDay) - Number(b.isDoneByDay));
};
