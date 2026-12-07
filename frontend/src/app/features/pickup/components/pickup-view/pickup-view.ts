import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslatePipe } from '@ngx-translate/core';
import { ControlErrorComponent } from '../../../../shared/components/control-error/control-error';
import { PickupForm, PickupLookup } from '../../../../store/pickup/pickup.state';

@Component({
  selector: 'app-pickup-view',
  imports: [
    FormField,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    TranslatePipe,
    ControlErrorComponent,
  ],
  templateUrl: './pickup-view.html',
  styleUrl: './pickup-view.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PickupViewComponent {
  readonly searchForm = input.required<FieldTree<PickupForm>>();
  readonly lookup = input.required<PickupLookup>();
  readonly canUndo = input(false);
  readonly busy = input(false);
  readonly searchSubmitted = output<void>();
  readonly deliveryRequested = output<void>();
  readonly undoRequested = output<void>();
  private readonly numberInput = viewChild<ElementRef<HTMLInputElement>>('numberInput');

  submit(event: Event): void {
    event.preventDefault();
    const field = this.searchForm().orderNumber;
    field().markAsTouched();
    if (!field().valid()) {
      field().focusBoundControl();
      this.numberInput()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    this.searchSubmitted.emit();
  }
}
