import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  signal,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButton, MatIconButton } from '@angular/material/button';
import { DateAdapter } from '@angular/material/core';
import { MatIcon } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { of } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { DateTimeFormatService } from '../../../core/date-time-format/date-time-format.service';
import { GlobalTrackingIntervalService } from '../../../core/global-tracking-interval/global-tracking-interval.service';
import { T } from '../../../t.const';
import { parseDbDateStr } from '../../../util/parse-db-date-str';
import { PlannerDayComponent } from '../planner-day/planner-day.component';
import { PlannerHistoryListComponent } from '../planner-history-list/planner-history-list.component';
import { PlannerHistoryService } from '../planner-history.service';
import { PlannerDay } from '../planner.model';
import { PlannerService } from '../planner.service';
import { getPlannerDaySummary, PlannerDaySummary } from '../util/get-planner-day-summary';
import { getDoneShade, getMonthViewWeeks } from '../util/month-view.util';

const SWIPE_THRESHOLD_PX = 50;

/** A month of done/total counts, with the tasks of the tapped day below it. */
@Component({
  selector: 'planner-month-view',
  templateUrl: './planner-month-view.component.html',
  styleUrl: './planner-month-view.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatButton,
    MatIconButton,
    MatIcon,
    TranslatePipe,
    PlannerDayComponent,
    PlannerHistoryListComponent,
  ],
})
export class PlannerMonthViewComponent {
  private _plannerService = inject(PlannerService);
  private _historyService = inject(PlannerHistoryService);
  private _dateTimeFormatService = inject(DateTimeFormatService);
  private _dateAdapter = inject(DateAdapter);
  private _elRef = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly T = T;
  readonly todayStr = inject(GlobalTrackingIntervalService).todayDateStr;

  /** `null` follows the current month. */
  private _shownMonth = signal<Date | null>(null);
  private _tappedDay = signal<string | null>(null);
  private _touchStart: { x: number; y: number } | null = null;

  private _monthStart = computed(() => {
    const date = this._shownMonth() ?? parseDbDateStr(this.todayStr());
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });

  weeks = computed(() =>
    getMonthViewWeeks(this._monthStart(), this._dateAdapter.getFirstDayOfWeek()),
  );

  private _monthDays = computed(() =>
    this.weeks()
      .flat()
      .flatMap((cell) => (cell ? [cell.dayDate] : [])),
  );

  // Past days come from the history alone: the planner forgets them.
  private _upcomingDays = computed(
    () => this._monthDays().filter((day) => day >= this.todayStr()),
    { equal: (a, b) => a.join() === b.join() },
  );

  private _plannerDays = toSignal(
    toObservable(this._upcomingDays).pipe(
      switchMap((days) =>
        days.length ? this._plannerService.getDays$(days) : of([] as PlannerDay[]),
      ),
    ),
    { initialValue: [] as PlannerDay[] },
  );

  summaries = computed(() => {
    const plannerDays = new Map(this._plannerDays().map((day) => [day.dayDate, day]));
    const today = this.todayStr();
    return new Map<string, PlannerDaySummary & { shade: number }>(
      this._monthDays().map((dayDate) => {
        const entries = this._historyService.entriesFor(dayDate);
        const plannerDay = dayDate >= today ? plannerDays.get(dayDate) : undefined;
        const summary = plannerDay
          ? getPlannerDaySummary(plannerDay, entries)
          : {
              total: entries.length,
              done: entries.filter((e) => e.isDoneByDay).length,
              unlisted: entries,
            };
        return [
          dayDate,
          { ...summary, shade: getDoneShade(summary.done, summary.total) },
        ];
      }),
    );
  });

  selectedDay = computed<string | null>(() => {
    const days = this._monthDays();
    const tapped = this._tappedDay();
    if (tapped && days.includes(tapped)) {
      return tapped;
    }
    return days.includes(this.todayStr()) ? this.todayStr() : null;
  });

  selectedSummary = computed(() => {
    const day = this.selectedDay();
    return day ? this.summaries().get(day) : undefined;
  });

  /** A list of one, so the template can rebuild the day when the date changes. */
  selectedPlannerDays = computed(() =>
    this._plannerDays().filter((day) => day.dayDate === this.selectedDay()),
  );

  monthTitle = computed(() =>
    this._monthStart().toLocaleDateString(this._dateTimeFormatService.textLocale(), {
      month: 'long',
      year: 'numeric',
    }),
  );

  weekdayLabels = computed(() => {
    const locale = this._dateTimeFormatService.textLocale();
    const first = this._dateAdapter.getFirstDayOfWeek();
    // 2023-01-01 is a Sunday
    return Array.from({ length: 7 }, (_, i) =>
      new Date(2023, 0, 1 + first + i).toLocaleDateString(locale, { weekday: 'short' }),
    );
  });

  selectedDayTitle = computed(() => {
    const day = this.selectedDay();
    return day
      ? parseDbDateStr(day).toLocaleDateString(this._dateTimeFormatService.textLocale(), {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
        })
      : '';
  });

  selectDay(dayDate: string): void {
    this._tappedDay.set(dayDate);
  }

  changeMonth(offset: number): void {
    const current = this._monthStart();
    this._shownMonth.set(new Date(current.getFullYear(), current.getMonth() + offset, 1));
  }

  showToday(): void {
    this._shownMonth.set(null);
    this._tappedDay.set(null);
  }

  onTouchStart(ev: TouchEvent): void {
    const touch = ev.touches[0];
    this._touchStart = { x: touch.clientX, y: touch.clientY };
  }

  onTouchEnd(ev: TouchEvent): void {
    const start = this._touchStart;
    this._touchStart = null;
    if (!start) return;
    const touch = ev.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < SWIPE_THRESHOLD_PX || Math.abs(dx) < Math.abs(dy)) return;
    const isRtl = getComputedStyle(this._elRef.nativeElement).direction === 'rtl';
    const isNext = isRtl ? dx > 0 : dx < 0;
    this.changeMonth(isNext ? 1 : -1);
  }
}
