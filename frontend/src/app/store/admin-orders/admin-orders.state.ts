import { AdminOrder, AdminOrderFormValue } from '../../shared/models/admin-order.model';
import { OrderItemImageState } from '../../shared/models/order-item-image.model';
import { loadPersistedAdminOrderStatuses } from '../../shared/services/admin-order-status-storage';

export type AdminItemImageRequest =
  | { status: 'initial' }
  | { status: 'loading'; orderId: string; itemId: string }
  | {
      status: 'loaded';
      orderId: string;
      itemId: string;
      data: OrderItemImageState;
      blob: Blob | null;
    }
  | { status: 'error'; orderId: string; itemId: string; errorCode: string };

export type AdminOrdersLoadStatus = 'initial' | 'loading' | 'loaded' | 'error';
export type AdminOrdersSaveStatus = 'initial' | 'loading' | 'success' | 'error';

export interface AdminOrderSearchForm {
  email: string;
  orderNumber: string;
  onlyWithoutFulfiller: boolean;
}

export interface AdminOrdersFilters {
  statuses: string[];
  categories: string[];
}

export interface AdminOrdersForm {
  search: AdminOrderSearchForm;
  filters: AdminOrdersFilters;
  editor: AdminOrderFormValue | null;
}

export interface AdminOrdersData {
  orders: AdminOrder[];
}

export interface AdminOrdersState {
  itemImage: AdminItemImageRequest;
  form: AdminOrdersForm;
  data: AdminOrdersData;
  loadStatus: AdminOrdersLoadStatus;
  saveStatus: AdminOrdersSaveStatus;
  errorCode: string | null;
  activeOrderId: string | null;
}

export const initialState: AdminOrdersState = {
  itemImage: { status: 'initial' },
  form: {
    search: { email: '', orderNumber: '', onlyWithoutFulfiller: false },
    filters: {
      statuses: loadPersistedAdminOrderStatuses() ?? ['released', 'in_review'],
      categories: [],
    },
    editor: null,
  },
  data: { orders: [] },
  loadStatus: 'initial',
  saveStatus: 'initial',
  errorCode: null,
  activeOrderId: null,
};
