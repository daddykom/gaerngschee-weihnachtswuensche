import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatRadioModule } from '@angular/material/radio';
import { TranslatePipe } from '@ngx-translate/core';
import { ControlErrorComponent } from '../../../../shared/components/control-error/control-error';
import { receiptConfirmation } from '../../../../shared/utils/gift-receipt';
import {
  GiftReceiptForm,
  GiftReceiptLookup,
  GiftReceiptSearchMode,
  GiftReceiptTextSearch,
} from '../../../../store/gift-receipts/gift-receipts.state';

@Component({
  selector: 'app-gift-receipt-view',
  imports: [
    FormField,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatRadioModule,
    TranslatePipe,
    ControlErrorComponent,
  ],
  templateUrl: './gift-receipt-view.component.html',
  styleUrl: './gift-receipt-view.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GiftReceiptViewComponent {
  readonly searchForm = input.required<FieldTree<GiftReceiptForm>>();
  readonly lookup = input.required<GiftReceiptLookup>();
  readonly searchMode = input<GiftReceiptSearchMode>('giftNumber');
  readonly textSearch = input.required<GiftReceiptTextSearch>();
  readonly searchSubmitted = output<void>();
  readonly textSearchSubmitted = output<void>();
  readonly searchModeChanged = output<GiftReceiptSearchMode>();
  readonly searchResultSelected = output<string>();
  readonly receiptStatus = input<string>('initial');
  readonly receiptRequested = output<void>();
  readonly busy = computed(() => ['confirming', 'saving'].includes(this.receiptStatus()));
  readonly canReceive = computed(() => {
    const lookup = this.lookup();
    return lookup.status === 'loaded' && receiptConfirmation(lookup.result) !== null;
  });
  private readonly numberInput = viewChild<ElementRef<HTMLInputElement>>('numberInput');
  private readonly textInput = viewChild<ElementRef<HTMLInputElement>>('textInput');

  submit(event: Event): void {
    event.preventDefault();
    if (this.busy()) return;
    const field =
      this.searchMode() === 'giftNumber'
        ? this.searchForm().giftNumber
        : this.searchForm().searchText;
    field().markAsTouched();
    if (!field().valid()) {
      field().focusBoundControl();
      (this.searchMode() === 'giftNumber'
        ? this.numberInput()
        : this.textInput()
      )?.nativeElement.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
      return;
    }
    if (this.searchMode() === 'giftNumber') {
      this.searchSubmitted.emit();
    } else {
      this.textSearchSubmitted.emit();
    }
  }

  modeChanged(value: unknown): void {
    if (value === 'giftNumber' || value === 'text') {
      this.searchModeChanged.emit(value);
    }
  }
}
