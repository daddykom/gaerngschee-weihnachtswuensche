import { PickupLookupResult } from '../../shared/models/pickup.model';

export interface PickupForm {
  orderNumber: string;
  token: string | null;
}

export type PickupLookup =
  | { status: 'initial' }
  | { status: 'loading' }
  | { status: 'loaded'; result: PickupLookupResult }
  | { status: 'error'; errorCode: string };

export interface PickupData {
  lookup: PickupLookup;
  delivery: PickupDelivery;
}

export type PickupDelivery =
  | { status: 'initial' }
  | { status: 'saving' }
  | { status: 'success'; mailStatus: 'sent' | 'pending' }
  | { status: 'error'; errorCode: string };

export interface PickupState {
  form: PickupForm;
  data: PickupData;
}

export const initialState: PickupState = {
  form: { orderNumber: '', token: null },
  data: { lookup: { status: 'initial' }, delivery: { status: 'initial' } },
};
