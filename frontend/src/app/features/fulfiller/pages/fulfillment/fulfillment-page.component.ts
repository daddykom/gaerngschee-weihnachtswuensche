import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Store } from '@ngrx/store';
import { environment } from '../../../../../environments/environment';
import { FulfillerWish } from '../../../../shared/models/fulfiller-order.model';
import { OrderItemPersonType } from '../../../../shared/models/order.model';
import { FulfillerOrdersActions } from '../../../../store/fulfiller-orders/fulfiller-orders.actions';
import { fulfillerOrdersFeature } from '../../../../store/fulfiller-orders/fulfiller-orders.feature';
import { FulfillmentListComponent } from '../../components/fulfillment-list/fulfillment-list.component';
import { FulfillerReservationDialog } from '../../components/reservation-dialog/fulfiller-reservation-dialog';

@Component({
  selector: 'app-fulfillment-page',
  imports: [FulfillmentListComponent],
  templateUrl: './fulfillment-page.component.html',
  styleUrl: './fulfillment-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FulfillmentPageComponent {
  private readonly store = inject(Store);
  private readonly dialog = inject(MatDialog);

  private readonly data = this.store.selectSignal(fulfillerOrdersFeature.selectData);
  private readonly formState = this.store.selectSignal(fulfillerOrdersFeature.selectForm);
  readonly orders = computed(() => this.data().orders);
  readonly imageBaseUrl = environment.apiUrl;

  imageFailed(event: { itemId: string; imagePath: string }): void {
    this.store.dispatch(FulfillerOrdersActions.imageLoadFailed(event));
  }
  readonly search = computed(() => this.formState().search);
  readonly category = computed(() => this.formState().category);
  readonly personType = computed(() => this.formState().personType);
  readonly loadStatus = this.store.selectSignal(fulfillerOrdersFeature.selectLoadStatus);

  constructor() {
    this.store.dispatch(FulfillerOrdersActions.pollingStarted());
  }

  searchChanged(search: string): void {
    this.store.dispatch(FulfillerOrdersActions.formChanged({ changes: { search: search } }));
  }

  categoryChanged(category: 'gift' | 'voucher' | ''): void {
    this.store.dispatch(FulfillerOrdersActions.formChanged({ changes: { category } }));
  }

  personTypeChanged(personType: OrderItemPersonType | ''): void {
    this.store.dispatch(FulfillerOrdersActions.formChanged({ changes: { personType } }));
  }

  reserve(wish: FulfillerWish): void {
    if (wish.fulfillmentStatus !== 'available') {
      return;
    }

    this.store.dispatch(FulfillerOrdersActions.reservationStarted({ itemId: wish.id }));
    this.dialog.open(FulfillerReservationDialog, {
      data: wish,
      width: 'calc(100vw - 2rem)',
      maxWidth: '40rem',
    });
  }
}
