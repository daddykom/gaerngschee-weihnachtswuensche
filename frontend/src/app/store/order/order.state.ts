import { Order, OrderFormValue } from '../../shared/models/order.model';

export type OrderLoadStatus = 'initial' | 'loading' | 'loaded' | 'error';
export type OrderSaveStatus = 'initial' | 'loading' | 'success' | 'error';
export type OrderForm = OrderFormValue;

export interface OrderData {
  order: Order | null;
  year: number | null;
  fairgateStatus: string | null;
  fairgateUserExists: boolean | null;
  childrenCount: number | null;
  adultsCount: number | null;
}

export interface OrderState {
  status: OrderLoadStatus;
  form: OrderForm;
  data: OrderData;
  errorCode: string | null;
  saveStatus: OrderSaveStatus;
  saveErrorCode: string | null;
}

export const initialState: OrderState = {
  status: 'initial',
  form: {
    password: '',
    passwordConfirmation: '',
    adultsCount: null,
    childrenCount: null,
    text: '',
    items: [],
  },
  data: {
    order: null,
    year: null,
    fairgateStatus: null,
    fairgateUserExists: null,
    childrenCount: null,
    adultsCount: null,
  },
  errorCode: null,
  saveStatus: 'initial',
  saveErrorCode: null,
};
