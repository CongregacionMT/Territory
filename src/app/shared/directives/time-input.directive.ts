import { Directive, ElementRef, forwardRef, inject, Renderer2 } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { parseTime24 } from '../utils/time-input.utils';

/**
 * 24-hour time field. The native time input follows the device locale and may demand AM/PM,
 * so this one takes plain text ("9", "930", "17:30") and stores it as "HH:mm".
 */
@Directive({
  selector: 'input[appTimeInput]',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => TimeInputDirective),
      multi: true,
    },
  ],
  host: {
    type: 'text',
    inputmode: 'numeric',
    autocomplete: 'off',
    placeholder: 'HH:mm',
    maxlength: '8',
    '(change)': 'commit()',
    '(blur)': 'onTouched()',
  },
})
export class TimeInputDirective implements ControlValueAccessor {
  private readonly element = inject<ElementRef<HTMLInputElement>>(ElementRef);
  private readonly renderer = inject(Renderer2);

  /** Last valid value, restored when what was typed is not a time. */
  private value = '';
  private onChange: (value: string) => void = () => undefined;
  onTouched: () => void = () => undefined;

  writeValue(value: string | null): void {
    this.value = value ?? '';
    this.display(this.value);
  }

  registerOnChange(onChange: (value: string) => void): void {
    this.onChange = onChange;
  }

  registerOnTouched(onTouched: () => void): void {
    this.onTouched = onTouched;
  }

  setDisabledState(isDisabled: boolean): void {
    this.renderer.setProperty(this.element.nativeElement, 'disabled', isDisabled);
  }

  commit(): void {
    const typed = this.element.nativeElement.value;
    const parsed = typed.trim() ? parseTime24(typed) : '';

    if (parsed !== null && parsed !== this.value) {
      this.value = parsed;
      this.onChange(parsed);
    }
    this.display(this.value);
  }

  private display(text: string): void {
    this.renderer.setProperty(this.element.nativeElement, 'value', text);
  }
}
