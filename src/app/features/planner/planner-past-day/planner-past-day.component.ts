import {
  ChangeDetectionStrategy,
  Component,
  computed,
  HostBinding,
  inject,
  input,
  signal,
} from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { DateTimeFormatService } from '../../../core/date-time-format/date-time-format.service';
import { ShortDate2Pipe } from '../../../ui/pipes/short-date2.pipe';
import { parseDbDateStr } from '../../../util/parse-db-date-str';
import { PlannerHistoryListComponent } from '../planner-history-list/planner-history-list.component';
import { PlannerHistoryService } from '../planner-history.service';

@Component({
  selector: 'planner-past-day',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIcon, ShortDate2Pipe, PlannerHistoryListComponent],
  template: `
    <div class="day-title">
      {{ weekday() }}
      <span class="date">{{ dayDate() | shortDate2 }}</span>
    </div>
    <button
      type="button"
      class="day-summary"
      [disabled]="!entries().length"
      [attr.aria-expanded]="isExpanded()"
      (click)="isExpanded.set(!isExpanded())"
    >
      <span>{{ doneCount() }}/{{ entries().length }}</span>
      <mat-icon>{{ isExpanded() ? 'expand_less' : 'expand_more' }}</mat-icon>
    </button>
    @if (isExpanded()) {
      <planner-history-list [entries]="entries()"></planner-history-list>
    }
  `,
  styleUrl: './planner-past-day.component.scss',
})
export class PlannerPastDayComponent {
  private _historyService = inject(PlannerHistoryService);
  private _dateTimeFormatService = inject(DateTimeFormatService);

  dayDate = input.required<string>();
  isExpanded = signal(false);

  @HostBinding('attr.data-day') get dataDayAttr(): string {
    return this.dayDate();
  }

  entries = computed(() => this._historyService.entriesFor(this.dayDate()));
  doneCount = computed(() => this.entries().filter((e) => e.isDoneByDay).length);
  weekday = computed(() =>
    parseDbDateStr(this.dayDate()).toLocaleDateString(
      this._dateTimeFormatService.textLocale(),
      { weekday: 'short' },
    ),
  );
}
