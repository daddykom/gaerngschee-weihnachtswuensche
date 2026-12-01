import { GiftReceiptResult } from '../../shared/models/gift-receipt.model';

export interface GiftReceiptForm {
  giftNumber: string;
}

export type GiftReceiptLookup =
  | { status: 'initial' }
  | { status: 'loading' }
  | { status: 'loaded'; result: GiftReceiptResult }
  | { status: 'error'; errorCode: string };

export interface GiftReceiptData {
  lookup: GiftReceiptLookup;
}

export interface GiftReceiptsState {
  form: GiftReceiptForm;
  data: GiftReceiptData;
  receipt:
    | { status: 'initial' | 'confirming' | 'saving' | 'saved' }
    | { status: 'error'; errorCode: string };
}

export const initialState: GiftReceiptsState = {
  form: { giftNumber: '' },
  data: { lookup: { status: 'initial' } },
  receipt: { status: 'initial' },
};
