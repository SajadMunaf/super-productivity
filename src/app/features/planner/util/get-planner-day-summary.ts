import { TaskCopy } from '../../tasks/task.model';
import { PlannerDay, ScheduleItemType } from '../planner.model';
import { DayTaskEntry } from './day-history.util';

export interface PlannerDaySummary {
  total: number;
  done: number;
  /** Tasks counted for the day that its task lists don't show, e.g. done ones. */
  unlisted: DayTaskEntry[];
}

export const getPlannerDaySummary = (
  day: PlannerDay,
  entries: DayTaskEntry[],
): PlannerDaySummary => {
  const listed: TaskCopy[] = [...day.tasks];
  let projections = day.noStartTimeRepeatProjections.length;
  for (const item of day.scheduledIItems) {
    if (item.type === ScheduleItemType.Task) {
      listed.push(item.task);
    } else if (item.type === ScheduleItemType.RepeatProjection) {
      projections++;
    }
  }
  const listedIds = new Set(listed.map((t) => t.id));
  const unlisted = entries.filter(
    (e) =>
      !listedIds.has(e.task.id) && !(e.task.parentId && listedIds.has(e.task.parentId)),
  );
  const entryIds = new Set(entries.map((e) => e.task.id));
  const all = new Map<string, boolean>(entries.map((e) => [e.task.id, e.isDoneByDay]));
  for (const t of listed) {
    if (!entryIds.has(t.id)) {
      all.set(t.id, t.isDone);
    }
  }
  // A sub task listed next to its parent is part of the parent's count.
  for (const t of listed) {
    if (t.parentId && all.has(t.parentId)) {
      all.delete(t.id);
    }
  }
  return {
    total: all.size + projections,
    done: [...all.values()].filter(Boolean).length,
    unlisted,
  };
};
