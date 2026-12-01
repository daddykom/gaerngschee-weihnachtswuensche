import { FulfillerCategory, FulfillerOrder } from '../../shared/models/fulfiller-order.model';
import { OrderItemPersonType } from '../../shared/models/order.model';

export type FulfillerOrdersLoadStatus = 'initial' | 'loading' | 'loaded' | 'error';
export type FulfillerOrdersReserveStatus = 'initial' | 'loading' | 'success' | 'error';

export interface FulfillerReservationForm {
  itemId: string | null;
  email: string;
  privacyAccepted: boolean;
}

export interface FulfillerOrdersForm {
  search: string;
  category: FulfillerCategory | '';
  personType: OrderItemPersonType | '';
  reservation: FulfillerReservationForm;
}

export interface FulfillerOrdersData {
  orders: FulfillerOrder[];
}

export interface FulfillerOrdersState {
  form: FulfillerOrdersForm;
  data: FulfillerOrdersData;
  loadStatus: FulfillerOrdersLoadStatus;
  errorCode: string | null;
  reservationStatus: FulfillerOrdersReserveStatus;
  reservationErrorCode: string | null;
}

export const initialState: FulfillerOrdersState = {
  form: {
    search: '',
    category: '',
    personType: '',
    reservation: { itemId: null, email: '', privacyAccepted: false },
  },
  data: { orders: [] },
  loadStatus: 'initial',
  errorCode: null,
  reservationStatus: 'initial',
  reservationErrorCode: null,
};
