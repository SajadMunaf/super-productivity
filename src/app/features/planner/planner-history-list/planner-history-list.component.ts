import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { MsToStringPipe } from '../../../ui/duration/ms-to-string.pipe';
import { TaskService } from '../../tasks/task.service';
import { PlannerHistoryService } from '../planner-history.service';
import { DayTaskEntry } from '../util/day-history.util';

/** Compact, read-only task rows for what happened on a day. */
@Component({
  selector: 'planner-history-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIcon, MsToStringPipe],
  template: `
    @for (entry of entries(); track entry.task.id) {
      <button
        type="button"
        class="row"
        [class.is-done]="entry.isDoneByDay"
        (click)="open(entry)"
      >
        <mat-icon>{{
          entry.isDoneByDay ? 'check_circle' : 'radio_button_unchecked'
        }}</mat-icon>
        <span class="title">{{ entry.task.title }}</span>
        @if (entry.timeSpent) {
          <span class="time">{{ entry.timeSpent | msToString }}</span>
        }
      </button>
    }
  `,
  styles: `
    .row {
      display: flex;
      align-items: center;
      gap: var(--s);
      width: 100%;
      padding: var(--s) var(--s-half);
      background: none;
      border: none;
      border-top: 1px solid var(--divider-color);
      color: inherit;
      font: inherit;
      text-align: start;
      cursor: pointer;
    }

    mat-icon {
      flex-shrink: 0;
      font-size: 20px;
      width: 20px;
      height: 20px;
      color: var(--text-color-muted);
    }

    .is-done mat-icon {
      color: var(--c-primary);
    }

    .title {
      flex: 1;
      min-width: 0;
      overflow-wrap: anywhere;
    }

    .time {
      color: var(--text-color-muted);
      font-size: var(--font-size-sm);
    }
  `,
})
export class PlannerHistoryListComponent {
  private _taskService = inject(TaskService);
  private _historyService = inject(PlannerHistoryService);

  entries = input.required<DayTaskEntry[]>();

  open(entry: DayTaskEntry): void {
    // Archived tasks have no detail panel; only tasks still in the store do.
    if (this._historyService.isActiveTask(entry.task.id)) {
      this._taskService.setSelectedId(entry.task.id);
    }
  }
}
