import { OrderStatus } from './order.model';

export type PickupFulfillmentStatus =
  | 'available'
  | 'pending_confirmation'
  | 'reserved'
  | 'received'
  | 'completed';

export interface PickupItem {
  id: string;
  itemNumber: number | null;
  category: 'gift' | 'voucher';
  currentTitle: string;
  currentDescription: string;
  publicationStatus: string;
  fulfillmentStatus: PickupFulfillmentStatus;
  receivedAt: string | null;
}

export interface PickupLookupResult {
  campaignYear: number;
  fairgateAvailable: boolean;
  client: {
    firstName: string | null;
    lastName: string | null;
  };
  order: {
    id: string;
    year: number;
    orderNumber: number | null;
    status: OrderStatus;
    deliveryStatus: 'ready' | 'delivered';
    items: PickupItem[];
  };
}
