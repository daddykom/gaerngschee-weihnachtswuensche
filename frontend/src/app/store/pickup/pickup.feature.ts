import { createFeature, createReducer, on } from '@ngrx/store';
import { PickupActions } from './pickup.actions';
import { initialState, PickupState } from './pickup.state';

export const pickupFeature = createFeature({
  name: 'pickup',
  reducer: createReducer<PickupState>(
    initialState,
    on(PickupActions.formChanged, (state, { changes }) => ({
      ...state,
      form: { ...state.form, ...changes },
      data: { lookup: { status: 'initial' } },
    })),
    on(PickupActions.searchSubmitted, (state) => ({
      ...state,
      data: { lookup: { status: 'loading' } },
    })),
    on(PickupActions.searchSucceeded, (state, { result }) => ({
      ...state,
      data: { lookup: { status: 'loaded', result } },
    })),
    on(PickupActions.searchFailed, (state, { errorCode }) => ({
      ...state,
      data: { lookup: { status: 'error', errorCode } },
    })),
  ),
});
