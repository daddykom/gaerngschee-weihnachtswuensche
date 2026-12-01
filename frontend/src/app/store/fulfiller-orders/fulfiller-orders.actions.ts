import { createActionGroup, emptyProps, props } from '@ngrx/store';
import {
  FulfillerOrder,
  FulfillerWishStatusUpdate,
} from '../../shared/models/fulfiller-order.model';
import { FulfillerOrdersForm } from './fulfiller-orders.state';

export const FulfillerOrdersActions = createActionGroup({
  source: 'Fulfiller Orders',
  events: {
    Load: emptyProps(),
    'Form Changed': props<{ changes: Partial<FulfillerOrdersForm> }>(),
    'Load Success': props<{ orders: FulfillerOrder[] }>(),
    'Load Failure': props<{ errorCode: string }>(),
    'Image Load Failed': props<{ itemId: string; imagePath: string }>(),
    'Reservation Started': props<{ itemId: string }>(),
    'Reservation Submitted': emptyProps(),
    'Reservation Request Success': props<{
      itemId: string;
      reservationExpiresAt: string;
    }>(),
    'Reservation Request Failure': props<{ errorCode: string }>(),
    'Polling Started': emptyProps(),
    'Wish Statuses Updated': props<{ items: FulfillerWishStatusUpdate[] }>(),
  },
});
