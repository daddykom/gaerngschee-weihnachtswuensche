import { createFeature, createReducer, createSelector, on } from '@ngrx/store';
import { AuthActions } from '../auth/auth.actions';
import { SessionActions } from '../auth/session.actions';
import { AdminOrdersActions } from './admin-orders.actions';
import { AdminOrdersState, initialState } from './admin-orders.state';

export const adminOrdersFeature = createFeature({
  name: 'adminOrders',
  reducer: createReducer<AdminOrdersState>(
    initialState,
    on(
      AdminOrdersActions.imageEditorEntered,
      AdminOrdersActions.imageReloadClicked,
      (state, { orderId, itemId }) => ({
        ...state,
        itemImage: { status: 'loading', orderId, itemId },
      }),
    ),
    on(AdminOrdersActions.imageLoaded, (state, { orderId, itemId, data, blob }) => ({
      ...state,
      itemImage: { status: 'loaded', orderId, itemId, data, blob },
    })),
    on(AdminOrdersActions.imageLoadFailed, (state, { orderId, itemId, errorCode }) => ({
      ...state,
      itemImage: { status: 'error', orderId, itemId, errorCode },
    })),
    on(
      AuthActions.logoutRequested,
      AuthActions.logoutRequestedWithRedirect,
      SessionActions.sessionExpired,
      (state) => ({ ...state, itemImage: { status: 'initial' } }),
    ),
    on(AdminOrdersActions.load, (state) => ({
      ...state,
      loadStatus: 'loading',
      errorCode: null,
      activeOrderId: null,
      form: { ...state.form, editor: null },
    })),
    on(AdminOrdersActions.loadSuccess, (state, { orders }) => ({
      ...state,
      data: { ...state.data, orders },
      loadStatus: 'loaded',
    })),
    on(AdminOrdersActions.loadFailure, (state, { errorCode }) => ({
      ...state,
      loadStatus: 'error',
      errorCode,
    })),
    on(AdminOrdersActions.save, (state) => ({ ...state, saveStatus: 'loading', errorCode: null })),
    on(AdminOrdersActions.formLoaded, (state, { orderId, form }) => ({
      ...state,
      activeOrderId: orderId,
      form: { ...state.form, editor: form },
    })),
    on(AdminOrdersActions.formChanged, (state, { orderId, changes }) =>
      orderId !== undefined && (state.activeOrderId !== orderId || state.form.editor === null)
        ? state
        : {
            ...state,
            form: {
              ...state.form,
              ...changes,
              search: changes.search
                ? { ...state.form.search, ...changes.search }
                : state.form.search,
              filters: changes.filters
                ? { ...state.form.filters, ...changes.filters }
                : state.form.filters,
            },
          },
    ),
    on(AdminOrdersActions.saveSuccess, (state, { order }) => ({
      ...state,
      data: {
        ...state.data,
        orders: state.data.orders.map((current) => (current.id === order.id ? order : current)),
      },
      saveStatus: 'success',
      activeOrderId: null,
      form: { ...state.form, editor: null },
    })),
    on(AdminOrdersActions.saveFailure, (state, { errorCode }) => ({
      ...state,
      saveStatus: 'error',
      errorCode,
    })),
  ),
  extraSelectors: ({ selectData, selectForm }) => ({
    selectFilteredOrders: createSelector(selectData, selectForm, (data, form) => {
      const orders = data.orders;
      const searchForm = form.search;
      const search = searchForm.email.trim().toLowerCase();
      const orderNumber = searchForm.orderNumber.trim();
      const matchingOrders = orders.filter(
        (order) =>
          (order.requesterEmail.toLowerCase().includes(search) ||
            order.items.some((item) => item.fulfillerEmail?.toLowerCase().includes(search))) &&
          (orderNumber === '' ||
            (/^\d+$/.test(orderNumber) && order.orderNumber === Number(orderNumber))),
      );
      return searchForm.onlyWithoutFulfiller
        ? matchingOrders
            .map((order) => ({
              ...order,
              items: order.items.filter((item) => !item.fulfillerEmail),
            }))
            .filter((order) => order.items.length > 0)
        : matchingOrders;
    }),
  }),
});

export const {
  selectItemImage: selectAdminItemImage,
  selectFilteredOrders: selectAdminFilteredOrders,
  selectLoadStatus: selectAdminOrdersLoadStatus,
  selectSaveStatus: selectAdminOrdersSaveStatus,
  selectActiveOrderId: selectAdminOrdersActiveOrderId,
  selectForm,
  selectData,
} = adminOrdersFeature;
