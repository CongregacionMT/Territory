import {
  Component,
  inject,
  input,
  ChangeDetectionStrategy,
  OnInit,
  DestroyRef,
} from '@angular/core';
import {
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  Validators,
  ReactiveFormsModule,
} from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { CartData, CartLocation } from '@core/models/Cart';
import { CartDataService } from '@core/services/cart-data.service';
import { NgClass } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { TimeInputDirective } from '../../../../shared/directives/time-input.directive';
import { headerClassesFor } from '../../../../shared/utils/day-card.utils';
import { weekdayIndex, weekdayName } from '../../../../shared/utils/weekday.utils';

const WEEK_DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

/** "Sábado" from a saved date or day name; empty when it is neither, so the admin picks one. */
function dayOfWeek(saved: string | undefined): string {
  return saved && weekdayIndex(saved) !== -1 ? weekdayName(saved) : '';
}
@Component({
  selector: 'app-cart-assignment-form',
  templateUrl: './cart-assignment-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, NgClass, TimeInputDirective],
})
export class CartAssignmentFormComponent implements OnInit {
  private readonly cartDataService = inject(CartDataService);
  private readonly fb = inject(FormBuilder);
  private readonly _snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);

  readonly cartData = input.required<CartData[]>();

  formCart: FormGroup = this.fb.group({
    cart: this.fb.array([]),
  });

  locations: CartLocation[] = [];
  protected readonly weekDays = WEEK_DAYS;

  ngOnInit(): void {
    // Load locations for the dropdown
    this.cartDataService
      .getLocations()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((res) => {
        this.locations = res.locations;
      });

    this.initializeForm();
  }

  get cartFormArray(): FormArray {
    return this.formCart.get('cart') as FormArray;
  }

  initializeForm(): void {
    this.cartFormArray.clear();
    const currentData = this.cartData();
    if (currentData.length === 0) {
      this.addInputForm();
    } else {
      currentData.forEach((cart) => {
        this.cartFormArray.push(this.createCartGroup(cart));
      });
    }
  }

  createCartGroup(cart: Partial<CartData>): FormGroup {
    return this.fb.group({
      assignment: new FormControl(cart.assignment || '', Validators.required.bind(Validators)),
      // The program repeats every week: only the day of the week matters, whatever was saved.
      date: new FormControl(dayOfWeek(cart.date), Validators.required.bind(Validators)),
      schedule: new FormControl(cart.schedule || ''),
      location: new FormControl(cart.location?.name || '', Validators.required.bind(Validators)),
      color: new FormControl(cart.color || 'secondary', Validators.required.bind(Validators)),
    });
  }

  addInputForm(): void {
    this.cartFormArray.push(this.createCartGroup({}));
  }

  deleteInputForm(index: number): void {
    this.cartFormArray.removeAt(index);
  }

  submitForm(): void {
    if (this.formCart.invalid) {
      this.openSnackBar('Por favor completa los campos requeridos.', 'cerrar');
      return;
    }

    // Remap the raw string location back to an object structure for saving
    const formValue = this.formCart.value as {
      cart: {
        assignment: string;
        date: string;
        schedule: string;
        location: string;
        color: string;
      }[];
    };

    const cart: CartData[] = formValue.cart.map((item) => {
      const selectedLocation = this.locations.find((l) => l.name === item.location);
      return {
        ...item,
        location: selectedLocation || { name: item.location, linkMap: '' },
      };
    });

    void this.cartDataService.putCartAssignment({ cart }).then(() => {
      this.openSnackBar('¡Programa del carrito actualizado! 😉', 'ok');
    });
  }

  openSnackBar(message: string, action: string): void {
    this._snackBar.open(message, action, {
      verticalPosition: 'top',
      duration: 3000,
    });
  }

  /** The select previews the exact header color the cart card will get (readable in both themes). */
  getColorSelectClasses(color: string): string {
    return `${headerClassesFor(color)} border-transparent`;
  }
}
