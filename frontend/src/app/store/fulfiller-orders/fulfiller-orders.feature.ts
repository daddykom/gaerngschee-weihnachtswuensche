import { createFeature, createReducer, on } from '@ngrx/store';
import { FulfillerOrdersActions } from './fulfiller-orders.actions';
import { FulfillerOrdersState, initialState } from './fulfiller-orders.state';

export const fulfillerOrdersFeature = createFeature({
  name: 'fulfillerOrders',
  reducer: createReducer<FulfillerOrdersState>(
    initialState,
    on(FulfillerOrdersActions.imageLoadFailed, (state, { itemId, imagePath }) => ({
      ...state,
      data: {
        ...state.data,
        orders: state.data.orders.map((order) => ({
          ...order,
          items: order.items.map((item) =>
            item.id === itemId && item.imagePath === imagePath
              ? { ...item, imagePath: null }
              : item,
          ),
        })),
      },
    })),
    on(FulfillerOrdersActions.load, (state) => ({
      ...state,
      loadStatus: 'loading',
      errorCode: null,
    })),
    on(FulfillerOrdersActions.formChanged, (state, { changes }) => ({
      ...state,
      form: {
        ...state.form,
        ...changes,
        reservation: changes.reservation
          ? { ...state.form.reservation, ...changes.reservation }
          : state.form.reservation,
      },
      loadStatus:
        (changes.search !== undefined ||
          changes.category !== undefined ||
          changes.personType !== undefined) &&
        (changes.search === undefined ||
          changes.search.trim().length >= 3 ||
          changes.search.trim() === '')
          ? 'loading'
          : state.loadStatus,
      errorCode: null,
    })),
    on(FulfillerOrdersActions.loadSuccess, (state, { orders }) => ({
      ...state,
      data: { ...state.data, orders },
      loadStatus: 'loaded',
      errorCode: null,
    })),
    on(FulfillerOrdersActions.loadFailure, (state, { errorCode }) => ({
      ...state,
      loadStatus: 'error',
      errorCode,
    })),
    on(FulfillerOrdersActions.reservationStarted, (state, { itemId }) => ({
      ...state,
      form: {
        ...state.form,
        reservation: { itemId, email: '', privacyAccepted: false },
      },
      reservationStatus: 'initial' as const,
      reservationErrorCode: null,
    })),
    on(FulfillerOrdersActions.reservationSubmitted, (state) => ({
      ...state,
      reservationStatus: 'loading' as const,
      reservationErrorCode: null,
    })),
    on(
      FulfillerOrdersActions.reservationRequestSuccess,
      (state, { itemId, reservationExpiresAt }) => ({
        ...state,
        data: {
          ...state.data,
          orders: state.data.orders.map((order) =>
            !order.items.some((item) => item.id === itemId)
              ? order
              : {
                  ...order,
                  items: order.items.map((item) =>
                    item.id === itemId
                      ? {
                          ...item,
                          fulfillmentStatus: 'pending_confirmation' as const,
                          reservationExpiresAt,
                        }
                      : item,
                  ),
                },
          ),
        },
        reservationStatus: 'success' as const,
        reservationErrorCode: null,
      }),
    ),
    on(FulfillerOrdersActions.reservationRequestFailure, (state, { errorCode }) => ({
      ...state,
      reservationStatus: 'error' as const,
      reservationErrorCode: errorCode,
    })),
    on(FulfillerOrdersActions.wishStatusesUpdated, (state, { items }) => ({
      ...state,
      data: {
        ...state.data,
        orders: state.data.orders.map((order) => ({
          ...order,
          items: order.items.map((item) => {
            const update = items.find((candidate) => candidate.id === item.id);
            return update
              ? {
                  ...item,
                  fulfillmentStatus: update.fulfillmentStatus,
                  reservedAt: update.reservedAt,
                  reservationExpiresAt: update.reservationExpiresAt,
                }
              : item;
          }),
        })),
      },
    })),
  ),
});

export const {
  selectForm,
  selectData,
  selectLoadStatus: selectFulfillerOrdersLoadStatus,
  selectReservationStatus: selectFulfillerReservationStatus,
  selectReservationErrorCode: selectFulfillerReservationErrorCode,
} = fulfillerOrdersFeature;

export const selectFulfillerOrders = (state: { fulfillerOrders: FulfillerOrdersState }) =>
  state.fulfillerOrders.data.orders;
export const selectFulfillerOrdersSearch = (state: { fulfillerOrders: FulfillerOrdersState }) =>
  state.fulfillerOrders.form.search;
export const selectFulfillerOrdersCategory = (state: { fulfillerOrders: FulfillerOrdersState }) =>
  state.fulfillerOrders.form.category;
export const selectFulfillerOrdersPersonType = (state: { fulfillerOrders: FulfillerOrdersState }) =>
  state.fulfillerOrders.form.personType;
export const selectFulfillerReservationForm = (state: { fulfillerOrders: FulfillerOrdersState }) =>
  state.fulfillerOrders.form.reservation;
