import { computed, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { Store } from '@ngrx/store';
import { from, of } from 'rxjs';
import { catchError, distinctUntilChanged, map, switchMap } from 'rxjs/operators';
import { DateService } from '../../core/date/date.service';
import { getDbDateStrWithOffset } from '../../util/get-db-date-str';
import { TaskArchiveService } from '../archive/task-archive.service';
import { Task } from '../tasks/task.model';
import { selectAllTasks, selectTaskFeatureState } from '../tasks/store/task.selectors';
import { buildDayIndex, DayTaskEntry, getDayEntries } from './util/day-history.util';

/** What happened on a given day, including tasks that were archived since. */
@Injectable({ providedIn: 'root' })
export class PlannerHistoryService {
  private _store = inject(Store);
  private _dateService = inject(DateService);
  private _taskArchiveService = inject(TaskArchiveService);

  private _toDayStr = (ts: number): string =>
    getDbDateStrWithOffset(ts, this._dateService.getStartOfNextDayDiffMs());

  private _stateTasks = toSignal(this._store.select(selectAllTasks), {
    initialValue: [] as Task[],
  });
  private _archivedTasks = signal<Task[]>([]);

  private _stateIndex = computed(() =>
    buildDayIndex(this._stateTasks() || [], this._toDayStr),
  );
  private _archiveIndex = computed(() =>
    buildDayIndex(this._archivedTasks(), this._toDayStr),
  );

  constructor() {
    // Archiving removes tasks from the state, so reload whenever the ids change.
    this._store
      .select(selectTaskFeatureState)
      .pipe(
        map((s) => s?.ids),
        distinctUntilChanged(),
        switchMap(() =>
          from(this._taskArchiveService.load()).pipe(catchError(() => of(null))),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((archive) => {
        if (archive) {
          this._archivedTasks.set(
            Object.values(archive.entities).filter((t): t is Task => !!t),
          );
        }
      });
  }

  isActiveTask(id: string): boolean {
    return (this._stateTasks() || []).some((t) => t.id === id);
  }

  entriesFor(day: string): DayTaskEntry[] {
    return getDayEntries(day, [this._archiveIndex(), this._stateIndex()], this._toDayStr);
  }
}
