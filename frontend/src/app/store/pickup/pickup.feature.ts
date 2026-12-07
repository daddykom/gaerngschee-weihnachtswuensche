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
      data: { lookup: { status: 'initial' }, delivery: { status: 'initial' } },
    })),
    on(PickupActions.searchSubmitted, (state) => ({
      ...state,
      data: { lookup: { status: 'loading' }, delivery: { status: 'initial' } },
    })),
    on(PickupActions.searchSucceeded, (state, { result }) => ({
      ...state,
      data: { lookup: { status: 'loaded', result }, delivery: { status: 'initial' } },
    })),
    on(PickupActions.searchFailed, (state, { errorCode }) => ({
      ...state,
      data: { lookup: { status: 'error', errorCode }, delivery: { status: 'initial' } },
    })),
    on(PickupActions.deliveryRequested, (state) => ({
      ...state,
      data: { ...state.data, delivery: { status: 'saving' } },
    })),
    on(PickupActions.deliverySucceeded, (state, { mailStatus }) => {
      const lookup = state.data.lookup;
      return {
        ...state,
        data: {
          lookup:
            lookup.status === 'loaded'
              ? {
                  status: 'loaded',
                  result: {
                    ...lookup.result,
                    order: { ...lookup.result.order, deliveryStatus: 'delivered' },
                  },
                }
              : lookup,
          delivery: { status: 'success', mailStatus },
        },
      };
    }),
    on(PickupActions.deliveryFailed, (state, { errorCode }) => ({
      ...state,
      data: { ...state.data, delivery: { status: 'error', errorCode } },
    })),
    on(PickupActions.undoRequested, (state) => ({
      ...state,
      data: { ...state.data, delivery: { status: 'saving' } },
    })),
    on(PickupActions.undoSucceeded, (state) => {
      const lookup = state.data.lookup;
      return {
        ...state,
        data: {
          lookup:
            lookup.status === 'loaded'
              ? {
                  status: 'loaded',
                  result: {
                    ...lookup.result,
                    order: { ...lookup.result.order, deliveryStatus: 'ready' },
                  },
                }
              : lookup,
          delivery: { status: 'initial' },
        },
      };
    }),
    on(PickupActions.undoFailed, (state, { errorCode }) => ({
      ...state,
      data: { ...state.data, delivery: { status: 'error', errorCode } },
    })),
  ),
});
