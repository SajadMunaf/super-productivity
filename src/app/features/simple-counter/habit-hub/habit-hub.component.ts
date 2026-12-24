import { CdkDrag, CdkDragDrop, CdkDropList } from '@angular/cdk/drag-drop';
import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { DateTimeFormatService } from '../../../core/date-time-format/date-time-format.service';
import { DateService } from '../../../core/date/date.service';
import { GlobalTrackingIntervalService } from '../../../core/global-tracking-interval/global-tracking-interval.service';
import { T } from '../../../t.const';
import { MsToStringPipe } from '../../../ui/duration/ms-to-string.pipe';
import { DIALOG_AUTO_FOCUS_TYPING } from '../../../util/dialog-auto-focus';
import { dragDelayForTouch } from '../../../util/input-intent';
import { moveItemInArray } from '../../../util/move-item-in-array';
import { parseDbDateStr } from '../../../util/parse-db-date-str';
import { DEFAULT_FIRST_DAY_OF_WEEK } from '../../../core/locale.constants';
import { GlobalConfigService } from '../../config/global-config.service';
import { DialogSimpleCounterEditSettingsComponent } from '../dialog-simple-counter-edit-settings/dialog-simple-counter-edit-settings.component';
import { DialogSimpleCounterEditComponent } from '../dialog-simple-counter-edit/dialog-simple-counter-edit.component';
import {
  getSimpleCounterStreakDuration,
  isAvoidHabit,
} from '../get-simple-counter-streak-duration';
import { EMPTY_SIMPLE_COUNTER } from '../simple-counter.const';
import { SimpleCounter, SimpleCounterType } from '../simple-counter.model';
import { SimpleCounterService } from '../simple-counter.service';
import {
  getHabitDayStatus,
  getMonthCells,
  HabitDayStatus,
  isHabitScheduled,
  MonthCell,
  tallyStatuses,
} from './habit-stats.util';

interface CalendarCell extends MonthCell {
  status: HabitDayStatus;
  /** Share of habits done, only in the all-habits calendar. */
  ratio: number | null;
  label: string;
}

@Component({
  selector: 'habit-hub',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CdkDrag,
    CdkDropList,
    MatButtonModule,
    MatIconModule,
    MsToStringPipe,
    NgTemplateOutlet,
    TranslatePipe,
  ],
  templateUrl: './habit-hub.component.html',
  styleUrl: './habit-hub.component.scss',
})
export class HabitHubComponent {
  private _simpleCounterService = inject(SimpleCounterService);
  private _dateService = inject(DateService);
  private _dateTimeFormatService = inject(DateTimeFormatService);
  private _globalConfigService = inject(GlobalConfigService);
  private _trackingIntervalService = inject(GlobalTrackingIntervalService);
  private _matDialog = inject(MatDialog);

  simpleCounters = input.required<SimpleCounter[]>();
  disabledSimpleCounters = input<SimpleCounter[]>([]);

  protected readonly T = T;
  protected readonly SimpleCounterType = SimpleCounterType;
  protected readonly dragDelayForTouch = dragDelayForTouch;

  view = signal<'day' | 'history'>('day');
  openHabitId = signal<string | null>(null);
  isShowDisabled = signal(false);
  private _pickedDay = signal<string | null>(null);
  private _month = signal<Date | null>(null);

  todayStr = computed(() => this._trackingIntervalService.todayDateStr());
  selectedDay = computed(() => this._pickedDay() ?? this.todayStr());
  month = computed(() => this._month() ?? parseDbDateStr(this.todayStr()));
  isCurrentMonth = computed(
    () => this._monthKey(this.month()) >= this._monthKey(parseDbDateStr(this.todayStr())),
  );

  openHabit = computed(
    () => this.simpleCounters().find((c) => c.id === this.openHabitId()) ?? null,
  );

  private _firstDayOfWeek = computed(
    () =>
      this._globalConfigService.localization()?.firstDayOfWeek ??
      DEFAULT_FIRST_DAY_OF_WEEK,
  );
  private _locale = computed(() => this._dateTimeFormatService.textLocale());
  private _cells = computed(() => getMonthCells(this.month(), this._firstDayOfWeek()));

  weekdayLabels = computed(() =>
    this._cells()
      .slice(0, 7)
      .map((c) => this._format(c.dayStr, { weekday: 'narrow' })),
  );
  monthLabel = computed(() =>
    this.month().toLocaleDateString(this._locale(), { month: 'long', year: 'numeric' }),
  );
  selectedDayLabel = computed(() =>
    this._format(this.selectedDay(), {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
    }),
  );

  dayRows = computed(() => {
    const day = this.selectedDay();
    const today = this.todayStr();
    return this.simpleCounters().map((counter) => ({
      counter,
      status: getHabitDayStatus(counter, day, today),
      value: counter.countOnDay?.[day] || 0,
      isScheduled: isHabitScheduled(counter, day),
      streak: this._streak(counter),
    }));
  });
  dayTally = computed(() => tallyStatuses(this.dayRows().map((r) => r.status)));

  habitCells = computed<CalendarCell[]>(() => {
    const habit = this.openHabit();
    const today = this.todayStr();
    if (!habit) return [];
    return this._cells().map((cell) => ({
      ...cell,
      status: getHabitDayStatus(habit, cell.dayStr, today),
      ratio: null,
      label: '',
    }));
  });

  allCells = computed<CalendarCell[]>(() => {
    const today = this.todayStr();
    const counters = this.simpleCounters();
    return this._cells().map((cell) => {
      const { done, total } = tallyStatuses(
        counters.map((c) => getHabitDayStatus(c, cell.dayStr, today)),
      );
      return {
        ...cell,
        status: 'none' as const,
        ratio: total ? done / total : null,
        label: total ? `${done}/${total}` : '',
      };
    });
  });

  /** Per habit: days done out of days counted in the shown month. */
  monthRows = computed(() => {
    const today = this.todayStr();
    const days = this._cells().filter((c) => c.isInMonth);
    return this.simpleCounters().map((counter) => {
      const tally = tallyStatuses(
        days.map((d) => getHabitDayStatus(counter, d.dayStr, today)),
      );
      return {
        counter,
        ...tally,
        percent: tally.total ? Math.round((tally.done / tally.total) * 100) : 0,
      };
    });
  });

  detail = computed(() => {
    const habit = this.openHabit();
    if (!habit) return null;
    const month = this.monthRows().find((r) => r.counter.id === habit.id);
    return {
      streak: this._streak(habit),
      month: month ? `${month.done}/${month.total}` : '0/0',
      percent: month?.percent ?? 0,
      totalDays: Object.keys(habit.countOnDay || {}).filter(
        (d) => getHabitDayStatus(habit, d, this.todayStr()) === 'done',
      ).length,
      row: this.dayRows().find((r) => r.counter.id === habit.id),
    };
  });

  showHabit(id: string): void {
    this.openHabitId.set(id);
  }

  selectDay(dayStr: string): void {
    if (dayStr <= this.todayStr()) {
      this._pickedDay.set(dayStr === this.todayStr() ? null : dayStr);
    }
  }

  shiftDay(diff: number): void {
    const d = parseDbDateStr(this.selectedDay());
    d.setDate(d.getDate() + diff);
    const dayStr = this._dateService.todayStr(d);
    this.selectDay(dayStr);
    this._month.set(parseDbDateStr(this.selectedDay()));
  }

  shiftMonth(diff: number): void {
    const month = this.month();
    this._month.set(new Date(month.getFullYear(), month.getMonth() + diff, 1, 12));
  }

  /** Checks off or counts up, depending on the kind of habit. */
  track(counter: SimpleCounter): void {
    const day = this.selectedDay();
    if (counter.type === SimpleCounterType.StopWatch) {
      this.editValue(counter);
      return;
    }
    const value = counter.countOnDay?.[day] || 0;
    const newVal = this.isCheckbox(counter) && value > 0 ? 0 : value + 1;
    this._simpleCounterService.setCounterForDate(counter.id, day, newVal);
  }

  isCheckbox(counter: SimpleCounter): boolean {
    return (
      counter.type === SimpleCounterType.ClickCounter &&
      !!counter.isTrackStreaks &&
      !isAvoidHabit(counter) &&
      (counter.streakMinValue || 1) === 1
    );
  }

  editValue(counter: SimpleCounter, ev?: Event): void {
    ev?.preventDefault();
    // Android fires a context menu during a long press.
    if (this._matDialog.openDialogs.length) return;
    this._matDialog.open(DialogSimpleCounterEditComponent, {
      data: {
        simpleCounter: { ...counter, countOnDay: { ...counter.countOnDay } },
        selectedDate: this.selectedDay(),
      },
      restoreFocus: true,
    });
  }

  editSettings(counter: SimpleCounter): void {
    this._openSettings({ ...counter, countOnDay: { ...counter.countOnDay } });
  }

  addHabit(): void {
    this._openSettings({ ...EMPTY_SIMPLE_COUNTER, isEnabled: true });
  }

  enableHabit(id: string): void {
    this._simpleCounterService.updateSimpleCounter(id, { isEnabled: true });
  }

  drop(event: CdkDragDrop<unknown>): void {
    if (event.previousIndex === event.currentIndex) return;
    this._simpleCounterService.updateOrder(
      moveItemInArray(this.simpleCounters(), event.previousIndex, event.currentIndex).map(
        (c) => c.id,
      ),
    );
  }

  private _openSettings(simpleCounter: object): void {
    this._matDialog.open(DialogSimpleCounterEditSettingsComponent, {
      autoFocus: DIALOG_AUTO_FOCUS_TYPING,
      data: { simpleCounter },
      restoreFocus: true,
      width: '600px',
    });
  }

  private _streak(counter: SimpleCounter): number {
    return counter.isTrackStreaks
      ? getSimpleCounterStreakDuration(
          counter,
          this._dateService.getStartOfNextDayDiffMs(),
        )
      : 0;
  }

  private _monthKey(d: Date): number {
    const monthsBeforeYear = d.getFullYear() * 12;
    return monthsBeforeYear + d.getMonth();
  }

  private _format(dayStr: string, options: Intl.DateTimeFormatOptions): string {
    return parseDbDateStr(dayStr).toLocaleDateString(this._locale(), options);
  }
}
