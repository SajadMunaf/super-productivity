import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PlannerComponent } from './planner.component';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { BehaviorSubject } from 'rxjs';
import { DateService } from '../../core/date/date.service';
import { selectTaskFeatureState } from '../tasks/store/task.selectors';
import { TaskState } from '../tasks/task.model';
import { GlobalTrackingIntervalService } from '../../core/global-tracking-interval/global-tracking-interval.service';
import { PlannerActions } from './store/planner.actions';

describe('PlannerComponent', () => {
  let fixture: ComponentFixture<PlannerComponent>;
  let mockDateService: jasmine.SpyObj<DateService>;
  let todayDateStr$: BehaviorSubject<string>;
  const taskIds = ['task-1', 'task-2'];

  beforeEach(async () => {
    todayDateStr$ = new BehaviorSubject<string>('2026-02-16');

    mockDateService = jasmine.createSpyObj('DateService', ['todayStr']);
    mockDateService.todayStr.and.returnValue('2026-02-16');

    await TestBed.configureTestingModule({
      imports: [PlannerComponent],
      providers: [
        { provide: DateService, useValue: mockDateService },
        { provide: GlobalTrackingIntervalService, useValue: { todayDateStr$ } },
        provideMockStore({
          selectors: [
            {
              selector: selectTaskFeatureState,
              value: { ids: taskIds, entities: {} },
            },
          ],
        }),
      ],
    })
      .overrideComponent(PlannerComponent, {
        set: { imports: [], template: '' },
      })
      .compileComponents();

    spyOn(TestBed.inject(MockStore), 'dispatch').and.callThrough();
    fixture = TestBed.createComponent(PlannerComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    TestBed.inject(MockStore).resetSelectors();
  });

  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  describe('planner cleanup dispatch', () => {
    const cleanupCalls = (): number =>
      (TestBed.inject(MockStore).dispatch as jasmine.Spy).calls
        .allArgs()
        .filter(
          ([a]) => a.type === PlannerActions.cleanupOldAndUndefinedPlannerTasks.type,
        ).length;

    it('dispatches once on init', () => {
      expect(cleanupCalls()).toBe(1);
    });

    // A tracked task replaces its entity every second; the ids array keeps its
    // reference, so the cleanup must not re-run on every tick.
    it('does not re-dispatch when only task entities change', () => {
      const store = TestBed.inject(MockStore);
      store.overrideSelector(selectTaskFeatureState, {
        ids: taskIds,
        entities: { task1: { id: 'task1' } },
      } as unknown as TaskState);
      store.refreshState();

      expect(cleanupCalls()).toBe(1);
    });

    it('re-dispatches when task ids change', () => {
      const store = TestBed.inject(MockStore);
      store.overrideSelector(selectTaskFeatureState, {
        ids: ['task-1'],
        entities: {},
      } as unknown as TaskState);
      store.refreshState();

      expect(cleanupCalls()).toBe(2);
    });

    it('re-dispatches when the logical day changes', () => {
      todayDateStr$.next('2026-02-17');

      expect(cleanupCalls()).toBe(2);
    });
  });
});
