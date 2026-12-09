import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  linkedSignal,
} from '@angular/core';
import { form, required, validate } from '@angular/forms/signals';
import { Store } from '@ngrx/store';
import { GiftReceiptsActions } from '../../../../store/gift-receipts/gift-receipts.actions';
import { giftReceiptsFeature } from '../../../../store/gift-receipts/gift-receipts.feature';
import { GiftReceiptForm } from '../../../../store/gift-receipts/gift-receipts.state';
import { GiftReceiptViewComponent } from '../../components/gift-receipt-view/gift-receipt-view.component';

@Component({
  selector: 'app-gift-receipt-container',
  imports: [GiftReceiptViewComponent],
  templateUrl: './gift-receipt-container.component.html',
  styleUrl: './gift-receipt-container.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GiftReceiptContainerComponent {
  private readonly store = inject(Store);
  readonly storeForm = this.store.selectSignal(giftReceiptsFeature.selectForm);
  readonly data = this.store.selectSignal(giftReceiptsFeature.selectData);
  readonly receipt = this.store.selectSignal(giftReceiptsFeature.selectReceipt);
  readonly formModel = linkedSignal(() => this.storeForm());
  readonly searchMode = computed(() => this.storeForm().searchMode);
  readonly searchForm = form<GiftReceiptForm>(this.formModel, (schema) => {
    required(schema.giftNumber);
    validate(schema.giftNumber, ({ value }) => {
      const number = value().trim();
      if (value() === '') return undefined;
      if (number === '') return { kind: 'required' };
      const parts = /^([1-9][0-9]{0,9})-([1-9][0-9]{0,9})$/.exec(number);
      return parts && Number(parts[1]) <= 2147483647 && Number(parts[2]) <= 2147483647
        ? undefined
        : { kind: 'format' };
    });
    required(schema.searchText);
    validate(schema.searchText, ({ value }) => {
      const text = value().trim();
      return text === '' || text.length >= 3 ? undefined : { kind: 'minLength' };
    });
  });

  constructor() {
    effect(() => {
      const giftNumber = this.formModel().giftNumber;
      if (giftNumber !== this.storeForm().giftNumber) {
        this.store.dispatch(GiftReceiptsActions.formChanged({ changes: { giftNumber } }));
      }
    });
    effect(() => {
      const searchText = this.formModel().searchText;
      if (searchText !== this.storeForm().searchText) {
        this.store.dispatch(GiftReceiptsActions.formChanged({ changes: { searchText } }));
      }
    });
  }

  search(): void {
    if (this.searchMode() === 'giftNumber') {
      const field = this.searchForm.giftNumber;
      field().markAsTouched();
      if (!field().valid()) return;
      this.store.dispatch(
        GiftReceiptsActions.searchSubmitted({ giftNumber: this.formModel().giftNumber.trim() }),
      );
      return;
    }

    const field = this.searchForm.searchText;
    field().markAsTouched();
    if (!field().valid()) return;
    this.store.dispatch(
      GiftReceiptsActions.textSearchSubmitted({ search: this.formModel().searchText.trim() }),
    );
  }

  changeSearchMode(mode: 'giftNumber' | 'text'): void {
    this.store.dispatch(GiftReceiptsActions.searchModeChanged({ mode }));
  }

  selectSearchResult(giftNumber: string): void {
    this.store.dispatch(
      GiftReceiptsActions.formChanged({
        changes: { searchMode: 'giftNumber', giftNumber },
      }),
    );
    this.store.dispatch(GiftReceiptsActions.searchSubmitted({ giftNumber }));
  }

  receive(): void {
    this.store.dispatch(GiftReceiptsActions.receiptRequested());
  }
}
