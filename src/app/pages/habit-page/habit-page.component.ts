import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SimpleCounterService } from '../../features/simple-counter/simple-counter.service';
import { HabitHubComponent } from '../../features/simple-counter/habit-hub/habit-hub.component';
import { map } from 'rxjs/operators';

@Component({
  selector: 'habit-page',
  standalone: true,
  imports: [CommonModule, HabitHubComponent],
  template: `
    <div class="page-wrapper">
      <habit-hub
        [simpleCounters]="(simpleCounters$ | async) || []"
        [disabledSimpleCounters]="(disabledSimpleCounters$ | async) || []"
      ></habit-hub>
    </div>
  `,
  styles: [
    `
      .page-wrapper {
        padding: 16px;
        width: 100%;
        margin: 0 auto;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HabitPageComponent {
  private _simpleCounterService = inject(SimpleCounterService);
  simpleCounters$ = this._simpleCounterService.enabledSimpleCounters$;
  disabledSimpleCounters$ = this._simpleCounterService.simpleCounters$.pipe(
    map((counters) => counters.filter((c) => !c.isEnabled)),
  );
}
