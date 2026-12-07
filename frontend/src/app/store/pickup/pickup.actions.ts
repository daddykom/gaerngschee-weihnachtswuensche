import { createActionGroup, props } from '@ngrx/store';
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
  },
});
