import { createActionGroup, emptyProps, props } from '@ngrx/store';
import { PickupForm } from './pickup.state';

export const PickupActions = createActionGroup({
  source: 'Pickup',
  events: {
    'Form Changed': props<{ changes: Partial<PickupForm> }>(),
    'Search Submitted': props<{ kind: 'orderNumber' | 'token'; value: string }>(),
    'Search Succeeded': props<{
      result: import('../../shared/models/pickup.model').PickupLookupResult;
    }>(),
    'Search Failed': props<{ errorCode: string }>(),
    'Delivery Requested': emptyProps(),
    'Delivery Succeeded': props<{ mailStatus: 'sent' | 'pending' }>(),
    'Delivery Failed': props<{ errorCode: string }>(),
    'Undo Requested': emptyProps(),
    'Undo Succeeded': emptyProps(),
    'Undo Failed': props<{ errorCode: string }>(),
  },
});
