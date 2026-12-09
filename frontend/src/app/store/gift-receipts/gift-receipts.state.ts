import { GiftReceiptResult, GiftReceiptSearchResult } from '../../shared/models/gift-receipt.model';

export type GiftReceiptSearchMode = 'giftNumber' | 'text';
export interface GiftReceiptForm {
  searchMode: GiftReceiptSearchMode;
  giftNumber: string;
  searchText: string;
}

export type GiftReceiptLookup =
  | { status: 'initial' }
  | { status: 'loading' }
  | { status: 'loaded'; result: GiftReceiptResult }
  | { status: 'error'; errorCode: string };

export type GiftReceiptTextSearch =
  | { status: 'initial' }
  | { status: 'loading' }
  | { status: 'loaded'; results: GiftReceiptSearchResult[]; hasMore: boolean }
  | { status: 'error'; errorCode: string };

export interface GiftReceiptData {
  lookup: GiftReceiptLookup;
  textSearch: GiftReceiptTextSearch;
}

export interface GiftReceiptsState {
  form: GiftReceiptForm;
  data: GiftReceiptData;
  receipt:
    | { status: 'initial' | 'confirming' | 'saving' | 'saved' }
    | { status: 'error'; errorCode: string };
}

export const initialState: GiftReceiptsState = {
  form: { searchMode: 'giftNumber', giftNumber: '', searchText: '' },
  data: { lookup: { status: 'initial' }, textSearch: { status: 'initial' } },
  receipt: { status: 'initial' },
};
