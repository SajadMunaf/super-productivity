import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DateAdapter } from '@angular/material/core';
import { of } from 'rxjs';
import { DateTimeFormatService } from '../../../core/date-time-format/date-time-format.service';
import { GlobalTrackingIntervalService } from '../../../core/global-tracking-interval/global-tracking-interval.service';
import { PlannerHistoryService } from '../planner-history.service';
import { PlannerDay } from '../planner.model';
import { PlannerService } from '../planner.service';
import { DayTaskEntry } from '../util/day-history.util';
import { PlannerMonthViewComponent } from './planner-month-view.component';

const entry = (id: string, isDoneByDay: boolean): DayTaskEntry =>
  ({ task: { id, isDone: isDoneByDay }, isDoneByDay, timeSpent: 0 }) as DayTaskEntry;

const plannerDay = (dayDate: string, ids: string[]): PlannerDay =>
  ({
    dayDate,
    tasks: ids.map((id) => ({ id, isDone: false })),
    scheduledIItems: [],
    noStartTimeRepeatProjections: [],
  }) as unknown as PlannerDay;

describe('PlannerMonthViewComponent', () => {
  let fixture: ComponentFixture<PlannerMonthViewComponent>;
  let component: PlannerMonthViewComponent;
  let getDays$: jasmine.Spy;
  const history = new Map<string, DayTaskEntry[]>([
    ['2026-12-10', [entry('a', true), entry('b', false)]],
  ]);

  beforeEach(async () => {
    getDays$ = jasmine
      .createSpy('getDays$')
      .and.callFake((days: string[]) =>
        of(days.map((d) => plannerDay(d, d === '2026-12-20' ? ['c'] : []))),
      );

    await TestBed.configureTestingModule({
      imports: [PlannerMonthViewComponent],
      providers: [
        { provide: PlannerService, useValue: { getDays$ } },
        {
          provide: PlannerHistoryService,
          useValue: { entriesFor: (day: string) => history.get(day) || [] },
        },
        { provide: DateTimeFormatService, useValue: { textLocale: () => 'en-US' } },
        { provide: DateAdapter, useValue: { getFirstDayOfWeek: () => 1 } },
        {
          provide: GlobalTrackingIntervalService,
          useValue: { todayDateStr: signal('2026-12-15') },
        },
      ],
    })
      .overrideComponent(PlannerMonthViewComponent, {
        set: { imports: [], template: '' },
      })
      .compileComponents();

    fixture = TestBed.createComponent(PlannerMonthViewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should count past days from the history', () => {
    const summary = component.summaries().get('2026-12-10');

    expect(summary?.done).toBe(1);
    expect(summary?.total).toBe(2);
    expect(summary?.shade).toBeGreaterThan(0);
  });

  it('should count upcoming days from the planner and only load those', () => {
    expect(component.summaries().get('2026-12-20')?.total).toBe(1);
    expect(getDays$.calls.mostRecent().args[0][0]).toBe('2026-12-15');
  });

  it('should select today until a day is tapped', () => {
    expect(component.selectedDay()).toBe('2026-12-15');

    component.selectDay('2026-12-20');

    expect(component.selectedDay()).toBe('2026-12-20');
    expect(component.selectedPlannerDays().length).toBe(1);
  });

  it('should move between months and come back to today', () => {
    component.changeMonth(1);

    expect(component.monthTitle()).toBe('January 2027');
    expect(component.selectedDay()).toBeNull();

    component.showToday();

    expect(component.monthTitle()).toBe('December 2026');
    expect(component.selectedDay()).toBe('2026-12-15');
  });
});
