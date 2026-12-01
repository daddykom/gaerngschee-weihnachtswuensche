import { FulfillerOrdersActions } from './fulfiller-orders.actions';
import { fulfillerOrdersFeature } from './fulfiller-orders.feature';
import { initialState } from './fulfiller-orders.state';

describe('fulfillerOrdersFeature', () => {
  const order = {
    id: 'order-1',
    year: 2026,
    orderNumber: 12,
    currentText: 'Familie',
    items: [
      {
        id: 'item-1',
        itemNumber: 1,
        wishNumber: '12-1',
        category: 'gift' as const,
        currentDescription: 'Bauklötze',
        fulfillmentStatus: 'available' as const,
        reservedAt: null,
        reservationExpiresAt: null,
      },
    ],
  };

  it('tracks filters and list loading states', () => {
    expect(
      fulfillerOrdersFeature.reducer(
        initialState,
        FulfillerOrdersActions.formChanged({ changes: { search: 'Bau' } }),
      ),
    ).toMatchObject({ form: { search: 'Bau' }, loadStatus: 'loading' });
    expect(
      fulfillerOrdersFeature.reducer(
        initialState,
        FulfillerOrdersActions.formChanged({ changes: { personType: 'child' } }),
      ),
    ).toMatchObject({ form: { personType: 'child' }, loadStatus: 'loading' });
    expect(
      fulfillerOrdersFeature.reducer(
        initialState,
        FulfillerOrdersActions.loadSuccess({ orders: [order] }),
      ),
    ).toMatchObject({ data: { orders: [order] }, loadStatus: 'loaded' });
  });

  it('falls back only for the matching image and ignores failures from an older image URL', () => {
    const imagePath = '/public/fulfiller/wishes/item-1/images/new-image';
    const withImage = { ...order, items: [{ ...order.items[0], imagePath }] };
    const state = { ...initialState, data: { orders: [withImage] } };
    expect(
      fulfillerOrdersFeature.reducer(
        state,
        FulfillerOrdersActions.imageLoadFailed({
          itemId: 'item-1',
          imagePath: '/old-image',
        }),
      ).data.orders[0].items[0].imagePath,
    ).toBe(imagePath);
    const result = fulfillerOrdersFeature.reducer(
      state,
      FulfillerOrdersActions.imageLoadFailed({
        itemId: 'item-1',
        imagePath,
      }),
    );
    expect(result.data.orders[0].items[0].imagePath).toBeNull();
    expect(state.data.orders[0].items[0].imagePath).toBe(imagePath);
    expect(result.loadStatus).toBe(state.loadStatus);
    expect(result.data.orders[0].items[0].currentDescription).toBe(
      order.items[0].currentDescription,
    );
  });

  it('patches only matching wish statuses without rebuilding the order list', () => {
    const state = { ...initialState, data: { orders: [order] } };
    const result = fulfillerOrdersFeature.reducer(
      state,
      FulfillerOrdersActions.wishStatusesUpdated({
        items: [
          {
            id: 'item-1',
            fulfillmentStatus: 'pending_confirmation',
            reservedAt: null,
            reservationExpiresAt: '2026-10-31T12:10:00Z',
          },
        ],
      }),
    );

    expect(result.data.orders[0].items[0]).toMatchObject({
      fulfillmentStatus: 'pending_confirmation',
      reservationExpiresAt: '2026-10-31T12:10:00Z',
    });
    expect(result.data.orders).not.toBe(state.data.orders);
  });
});
