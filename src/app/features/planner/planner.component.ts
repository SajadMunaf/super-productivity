import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Store } from '@ngrx/store';
import { DateService } from '../../core/date/date.service';
import { PlannerActions } from './store/planner.actions';
import { selectTaskFeatureState } from '../tasks/store/task.selectors';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CdkDropListGroup } from '@angular/cdk/drag-drop';
import { CdkScrollable } from '@angular/cdk/scrolling';
import { PlannerMonthViewComponent } from './planner-month-view/planner-month-view.component';
import { GlobalTrackingIntervalService } from '../../core/global-tracking-interval/global-tracking-interval.service';
import { combineLatest } from 'rxjs';
import { distinctUntilChanged, map } from 'rxjs/operators';

@Component({
  selector: 'planner',
  templateUrl: './planner.component.html',
  styleUrl: './planner.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CdkDropListGroup, CdkScrollable, PlannerMonthViewComponent],
})
export class PlannerComponent {
  private _store = inject(Store);
  private _dateService = inject(DateService);
  private _globalTrackingIntervalService = inject(GlobalTrackingIntervalService);

  constructor() {
    // Keyed on the ids array (its ref survives entity-only updates such as the
    // per-second time-tracking tick) plus the logical day, the two inputs the
    // cleanup reducer actually depends on.
    combineLatest([
      this._store.select(selectTaskFeatureState).pipe(
        map((taskState) => taskState.ids as string[]),
        distinctUntilChanged(),
      ),
      this._globalTrackingIntervalService.todayDateStr$,
    ])
      .pipe(takeUntilDestroyed())
      .subscribe(([allTaskIds]) => {
        this._store.dispatch(
          PlannerActions.cleanupOldAndUndefinedPlannerTasks({
            today: this._dateService.todayStr(),
            allTaskIds,
          }),
        );
      });
  }
}
