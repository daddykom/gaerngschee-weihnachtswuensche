import { createFeature, createReducer, createSelector, on } from '@ngrx/store';
import { OrderActions } from './order.actions';
import { initialState, OrderState } from './order.state';

export const orderFeature = createFeature({
  name: 'order',
  reducer: createReducer<OrderState>(
    initialState,
    on(OrderActions.load, (state) => ({ ...state, status: 'loading', errorCode: null })),
    on(OrderActions.loadSuccess, (state, { overview }) => ({
      ...state,
      status: 'loaded',
      data: {
        order: overview.order,
        year: overview.year,
        fairgateStatus: overview.fairgateStatus,
        fairgateUserExists: overview.fairgateUserExists,
        childrenCount: overview.childrenCount,
        adultsCount: overview.adultsCount,
      },
      form: {
        ...state.form,
        adultsCount: overview.order?.adultsCount ?? overview.adultsCount,
        childrenCount: overview.order?.childrenCount ?? overview.childrenCount,
        text: overview.order?.currentText ?? '',
        items:
          overview.order?.items.map((item) => ({
            id: item.id,
            category: item.category,
            personType: item.personType ?? null,
            personIndex: item.personIndex ?? null,
            title: item.currentTitle,
            description: item.currentDescription || item.currentTitle,
            giftLink: item.giftLink ?? '',
            personalMessage: item.personalMessage ?? item.currentReason ?? '',
          })) ?? [],
      },
      errorCode: null,
    })),
    on(OrderActions.loadFailure, (state, { errorCode }) => ({
      ...state,
      status: 'error',
      errorCode,
    })),
    on(OrderActions.formChanged, (state, { changes }) => ({
      ...state,
      form: { ...state.form, ...changes },
    })),
    on(OrderActions.itemFormChanged, (state, { itemId, changes }) => ({
      ...state,
      form: {
        ...state.form,
        items: state.form.items.map((item) =>
          item.id === itemId ? { ...item, ...changes } : item,
        ),
      },
    })),
    on(OrderActions.save, OrderActions.draftSaveClicked, (state) => ({
      ...state,
      saveStatus: 'loading',
      saveErrorCode: null,
    })),
    on(OrderActions.saveSuccess, (state, { result }) => ({
      ...state,
      data: { ...state.data, order: result.order },
      saveStatus: 'success',
      saveErrorCode: null,
    })),
    on(OrderActions.saveFailure, (state, { errorCode }) => ({
      ...state,
      saveStatus: 'error',
      saveErrorCode: errorCode,
    })),
  ),
});

export const {
  name: orderFeatureName,
  reducer: orderReducer,
  selectOrderState,
  selectStatus: selectOrderStatus,
  selectForm,
  selectData,
  selectErrorCode: selectOrderErrorCode,
  selectSaveStatus: selectOrderSaveStatus,
  selectSaveErrorCode: selectOrderSaveErrorCode,
} = orderFeature;

export const selectOrder = createSelector(selectData, (data) => data.order);
export const selectOrderYear = createSelector(selectData, (data) => data.year);
export const selectOrderFairgateStatus = createSelector(selectData, (data) => data.fairgateStatus);
export const selectOrderFairgateUserExists = createSelector(
  selectData,
  (data) => data.fairgateUserExists,
);
export const selectOrderChildrenCount = createSelector(selectData, (data) => data.childrenCount);
export const selectOrderAdultsCount = createSelector(selectData, (data) => data.adultsCount);
export const selectOrderForm = selectForm;

export const selectOrderItemFeedback = createSelector(
  selectOrder,
  (order): Record<string, string> => {
    if (!order || !['draft', 'changes_requested'].includes(order.status)) {
      return {};
    }

    return Object.fromEntries(
      order.items
        .filter(
          (item) =>
            ['draft', 'rejected'].includes(item.status) && (item.adminNotes ?? '').trim() !== '',
        )
        .map((item) => [item.id, item.adminNotes ?? '']),
    );
  },
);
