import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  input,
} from '@angular/core';

/** Icons available in `src/styles/_icons.scss`. */
export type IconName =
  | 'alert'
  | 'bell'
  | 'book'
  | 'calendar'
  | 'calplus'
  | 'cards'
  | 'chart'
  | 'check'
  | 'clock'
  | 'cloud'
  | 'down'
  | 'download'
  | 'edit'
  | 'eye'
  | 'eye-off'
  | 'home'
  | 'left'
  | 'lock'
  | 'login'
  | 'logout'
  | 'map'
  | 'more'
  | 'pin'
  | 'refresh'
  | 'right'
  | 'search'
  | 'shield'
  | 'trash'
  | 'upload'
  | 'user'
  | 'users'
  | 'wifi-off';

/**
 * Decorative icon. It takes the surrounding text color and is hidden from screen readers:
 * put the accessible name on the button or link that contains it.
 */
@Component({
  selector: 'app-icon',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'cssClass()',
    'aria-hidden': 'true',
  },
})
export class IconComponent {
  readonly name = input.required<IconName>();
  readonly small = input(false, { transform: booleanAttribute });

  protected readonly cssClass = computed(() => {
    const size = this.small() ? ' ic-sm' : '';
    return `ic ic-${this.name()}${size}`;
  });
}
