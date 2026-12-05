import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'app-legend-item',
  standalone: true,
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div [class]="'border rounded-xl p-5 border-l-4 ' + bgClass() + ' ' + borderClass()">
      <div [class]="'font-bold mb-3 ' + textClass()">{{ title() }}</div>
      <div class="flex items-center mb-3">
        <input
          [formControl]="control()"
          class="w-20 min-h-10 bg-surface border border-outline text-content rounded-l-md px-3 py-1.5 text-center text-base focus:outline-none focus:border-primary"
          type="number"
          [attr.aria-label]="ariaLabel()"
        />
        <span
          class="min-h-10 inline-flex items-center bg-surface-3 border border-outline border-l-0 text-content-muted px-3 text-sm rounded-r-md"
          >días</span
        >
      </div>
      <div class="text-sm text-content-muted">{{ description() }}</div>
    </div>
  `,
})
export class LegendItemComponent {
  title = input.required<string>();
  description = input.required<string>();
  control = input.required<FormControl>();
  ariaLabel = input.required<string>();

  bgClass = input.required<string>();
  borderClass = input.required<string>();
  textClass = input.required<string>();
}
