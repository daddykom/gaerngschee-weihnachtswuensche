import { PickupActions } from './pickup.actions';
import { pickupFeature } from './pickup.feature';
import { initialState } from './pickup.state';

describe('pickupFeature', () => {
  it('stores form changes immutably and clears stale lookup data', () => {
    const loaded = pickupFeature.reducer(
      initialState,
      PickupActions.searchSucceeded({ result: { order: { id: 'order' } } as never }),
    );

    const changed = pickupFeature.reducer(
      loaded,
      PickupActions.formChanged({ changes: { orderNumber: '12' } }),
    );

    expect(changed.form).toEqual({ orderNumber: '12', token: null });
    expect(changed.data.lookup).toEqual({ status: 'initial' });
    expect(loaded.data.lookup.status).toBe('loaded');
  });

  it('models loading, success and failure explicitly', () => {
    const loading = pickupFeature.reducer(
      initialState,
      PickupActions.searchSubmitted({ kind: 'orderNumber', value: '12' }),
    );
    expect(loading.data.lookup).toEqual({ status: 'loading' });

    const failed = pickupFeature.reducer(
      loading,
      PickupActions.searchFailed({ errorCode: 'PICKUP_NOT_FOUND' }),
    );
    expect(failed.data.lookup).toEqual({ status: 'error', errorCode: 'PICKUP_NOT_FOUND' });
  });

  it('marks a successful delivery without replacing the loaded order', () => {
    const loaded = pickupFeature.reducer(
      initialState,
      PickupActions.searchSucceeded({
        result: {
          order: { id: 'order', deliveryStatus: 'ready' },
        } as never,
      }),
    );

    const delivered = pickupFeature.reducer(
      loaded,
      PickupActions.deliverySucceeded({ mailStatus: 'sent' }),
    );

    expect(delivered.data.lookup).toMatchObject({
      status: 'loaded',
      result: { order: { id: 'order', deliveryStatus: 'delivered' } },
    });
    expect(delivered.data.delivery).toEqual({ status: 'success', mailStatus: 'sent' });
  });
});
