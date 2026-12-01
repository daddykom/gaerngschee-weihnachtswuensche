import { AdminOrder } from '../../shared/models/admin-order.model';
import { AdminOrdersActions } from './admin-orders.actions';
import { adminOrdersFeature } from './admin-orders.feature';
import { initialState } from './admin-orders.state';

describe('adminOrdersFeature', () => {
  const order: AdminOrder = {
    id: 'order-1',
    userId: 'user-1',
    requesterEmail: 'person@example.com',
    year: 2026,
    orderNumber: 12,
    status: 'released',
    adultsCount: 1,
    childrenCount: 0,
    originalText: null,
    currentText: null,
    adminNotes: null,
    fairgateStatus: 'valid',
    fairgateAdultsCount: 1,
    fairgateChildrenCount: 0,
    processingYear: 2026,
    releasedAt: null,
    definitiveAt: null,
    confirmationEmailSentAt: null,
    fairgateReminderEmailSentAt: null,
    items: [],
    createdAt: null,
    updatedAt: null,
  };

  const editor = {
    status: order.status,
    currentText: 'Edited family text',
    adminNotes: 'Family feedback',
    adultsCount: 1,
    childrenCount: 0,
    items: [],
  };

  it('tracks protected image loading independently of the form', () => {
    const identity = { orderId: 'order-1', itemId: 'item-1' };
    const loading = adminOrdersFeature.reducer(
      initialState,
      AdminOrdersActions.imageEditorEntered(identity),
    );
    expect(loading.itemImage).toEqual({ status: 'loading', ...identity });

    const loaded = adminOrdersFeature.reducer(
      loading,
      AdminOrdersActions.imageLoaded({
        ...identity,
        data: { revision: 2, image: null },
        blob: null,
      }),
    );
    expect(loaded.itemImage).toEqual({
      status: 'loaded',
      ...identity,
      data: { revision: 2, image: null },
      blob: null,
    });
    expect(loaded.form).toBe(initialState.form);
  });

  it('stores orders in data and preserves form values on list loads', () => {
    const searched = adminOrdersFeature.reducer(
      initialState,
      AdminOrdersActions.formChanged({
        changes: {
          search: { ...initialState.form.search, email: 'Example' },
        },
      }),
    );
    const filtered = adminOrdersFeature.reducer(
      searched,
      AdminOrdersActions.formChanged({
        changes: { filters: { statuses: ['definitive'], categories: ['gift'] } },
      }),
    );
    const loaded = adminOrdersFeature.reducer(
      filtered,
      AdminOrdersActions.loadSuccess({ orders: [order] }),
    );

    expect(loaded.data.orders).toEqual([order]);
    expect(loaded.form.search.email).toBe('Example');
    expect(loaded.form.filters).toEqual({ statuses: ['definitive'], categories: ['gift'] });
    expect(loaded.loadStatus).toBe('loaded');
  });

  it('keeps an active editor only in form and ignores another order', () => {
    const loaded = adminOrdersFeature.reducer(
      { ...initialState, data: { orders: [order] } },
      AdminOrdersActions.formLoaded({ orderId: order.id, form: editor }),
    );
    const changed = adminOrdersFeature.reducer(
      loaded,
      AdminOrdersActions.formChanged({
        orderId: order.id,
        changes: { editor: { ...editor, status: 'changes_requested' } },
      }),
    );

    expect(changed.form.editor).toEqual({ ...editor, status: 'changes_requested' });
    expect(changed.data.orders).toBe(loaded.data.orders);
    expect(
      adminOrdersFeature.reducer(
        changed,
        AdminOrdersActions.formChanged({
          orderId: 'other-order',
          changes: { editor: { ...editor, adminNotes: 'Other feedback' } },
        }),
      ),
    ).toBe(changed);
  });

  it('clears the active editor on reload and successful save but retains it on failure', () => {
    const state = {
      ...initialState,
      data: { orders: [order] },
      activeOrderId: order.id,
      form: { ...initialState.form, editor },
    };
    expect(adminOrdersFeature.reducer(state, AdminOrdersActions.load()).form.editor).toBeNull();
    expect(
      adminOrdersFeature.reducer(state, AdminOrdersActions.saveSuccess({ order, mailSent: true }))
        .form.editor,
    ).toBeNull();
    expect(
      adminOrdersFeature.reducer(state, AdminOrdersActions.saveFailure({ errorCode: 'FAILED' }))
        .form.editor,
    ).toBe(editor);
  });

  it('filters orders by email, order number and unassigned items', () => {
    const assigned = { id: 'assigned', fulfillerEmail: 'giver@example.com' };
    const unassigned = { id: 'unassigned', fulfillerEmail: null };
    const orders = [
      { ...order, requesterEmail: 'Anna@Example.ch', items: [assigned, unassigned] },
      { ...order, id: 'order-2', orderNumber: 123, requesterEmail: 'other@example.org' },
    ] as AdminOrder[];

    expect(
      adminOrdersFeature.selectFilteredOrders.projector(
        { orders },
        {
          ...initialState.form,
          search: { ...initialState.form.search, email: ' na@example ' },
        },
      ),
    ).toEqual([orders[0]]);

    expect(
      adminOrdersFeature.selectFilteredOrders.projector(
        { orders },
        {
          ...initialState.form,
          search: { ...initialState.form.search, orderNumber: '123' },
        },
      ),
    ).toEqual([orders[1]]);

    expect(
      adminOrdersFeature.selectFilteredOrders.projector(
        { orders },
        {
          ...initialState.form,
          search: { ...initialState.form.search, onlyWithoutFulfiller: true },
        },
      ),
    ).toEqual([{ ...orders[0], items: [unassigned] }]);
  });
});
