import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Store } from '@ngrx/store';
import { environment } from '../../../../../environments/environment';
import { FulfillerWish } from '../../../../shared/models/fulfiller-order.model';
import { OrderItemPersonType } from '../../../../shared/models/order.model';
import { frontendConfigFeature } from '../../../../store/frontend-config/frontend-config.feature';
import { FulfillerOrdersActions } from '../../../../store/fulfiller-orders/fulfiller-orders.actions';
import { fulfillerOrdersFeature } from '../../../../store/fulfiller-orders/fulfiller-orders.feature';
import {
  FulfillerHandoverDetails,
  FulfillmentListComponent,
} from '../../components/fulfillment-list/fulfillment-list.component';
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
  private readonly configData = this.store.selectSignal(frontendConfigFeature.selectData);
  readonly orders = computed(() => this.data().orders);
  readonly imageBaseUrl = environment.apiUrl;
  readonly handoverDetails = computed<FulfillerHandoverDetails | null>(() => {
    const date = this.configValue('fulfiller_handover_date') ?? '';
    const time = this.configValue('fulfiller_handover_time') ?? '';
    const location = this.configValue('fulfiller_handover_location') ?? '';

    return date || time || location ? { date, time, location } : null;
  });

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

  private configValue(variableName: string): string | null {
    const value = this.configData().publicConfigs.find(
      (config) => config.variableName === variableName,
    )?.value;
    return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
  }
}
