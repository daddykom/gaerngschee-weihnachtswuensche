import { HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { catchError, filter, map, of, switchMap, takeUntil } from 'rxjs';
import { PickupService } from '../../shared/services/pickup.service';
import { NotificationActions } from '../notification/notification.actions';
import { PickupActions } from './pickup.actions';
import { pickupFeature } from './pickup.feature';

const errorCode = (error: HttpErrorResponse): string =>
  typeof error.error?.error?.code === 'string' ? error.error.error.code : 'REQUEST_FAILED';

export const searchPickupEffect = createEffect(
  (actions$ = inject(Actions), service = inject(PickupService)) =>
    actions$.pipe(
      ofType(PickupActions.searchSubmitted),
      switchMap(({ kind, value }) =>
        (kind === 'token' ? service.lookupByToken(value) : service.lookupByOrderNumber(value)).pipe(
          map((result) => PickupActions.searchSucceeded({ result })),
          catchError((error: HttpErrorResponse) =>
            of(PickupActions.searchFailed({ errorCode: errorCode(error) })),
          ),
          takeUntil(actions$.pipe(ofType(PickupActions.formChanged))),
        ),
      ),
    ),
  { functional: true },
);

export const clearPickupNotificationEffect = createEffect(
  (actions$ = inject(Actions)) =>
    actions$.pipe(
      ofType(PickupActions.searchSubmitted),
      map(() => NotificationActions.clear()),
    ),
  { functional: true },
);

export const showPickupSearchErrorEffect = createEffect(
  (actions$ = inject(Actions)) =>
    actions$.pipe(
      ofType(PickupActions.searchFailed),
      filter(({ errorCode }) => errorCode !== 'SESSION_EXPIRED'),
      map(({ errorCode }) =>
        NotificationActions.show({
          variant: errorCode === 'PICKUP_NOT_FOUND' ? 'warning' : 'error',
          titleKey: 'app.pickup.errorTitle',
          messageKey: `app.pickup.errors.${['PICKUP_NOT_FOUND', 'INVALID_PICKUP_LOOKUP'].includes(errorCode) ? errorCode : 'REQUEST_FAILED'}`,
        }),
      ),
    ),
  { functional: true },
);

export const showFairgateUnavailableEffect = createEffect(
  (actions$ = inject(Actions)) =>
    actions$.pipe(
      ofType(PickupActions.searchSucceeded),
      filter(({ result }) => !result.fairgateAvailable),
      map(() =>
        NotificationActions.show({
          variant: 'info',
          titleKey: 'app.pickup.fairgateUnavailableTitle',
          messageKey: 'app.pickup.fairgateUnavailable',
        }),
      ),
    ),
  { functional: true },
);

export const deliverPickupEffect = createEffect(
  (actions$ = inject(Actions), service = inject(PickupService), store = inject(Store)) =>
    actions$.pipe(
      ofType(PickupActions.deliveryRequested),
      switchMap(() => {
        const form = store.selectSignal(pickupFeature.selectForm)();
        const request = form.token
          ? service.deliverByToken(form.token)
          : service.deliverByOrderNumber(form.orderNumber);
        return request.pipe(
          map(({ mailStatus }) => PickupActions.deliverySucceeded({ mailStatus })),
          catchError((error: HttpErrorResponse) =>
            of(PickupActions.deliveryFailed({ errorCode: errorCode(error) })),
          ),
        );
      }),
    ),
  { functional: true },
);

export const showPickupDeliveryErrorEffect = createEffect(
  (actions$ = inject(Actions)) =>
    actions$.pipe(
      ofType(PickupActions.deliveryFailed),
      map(({ errorCode }) =>
        NotificationActions.show({
          variant: 'error',
          titleKey: 'app.pickup.deliveryErrorTitle',
          messageKey: `app.pickup.errors.${errorCode === 'PICKUP_NOT_READY' ? errorCode : 'REQUEST_FAILED'}`,
        }),
      ),
    ),
  { functional: true },
);

export const undoPickupEffect = createEffect(
  (actions$ = inject(Actions), service = inject(PickupService), store = inject(Store)) =>
    actions$.pipe(
      ofType(PickupActions.undoRequested),
      switchMap(() => {
        const form = store.selectSignal(pickupFeature.selectForm)();
        const request = form.token
          ? service.undoByToken(form.token)
          : service.undoByOrderNumber(form.orderNumber);
        return request.pipe(
          map(() => PickupActions.undoSucceeded()),
          catchError((error: HttpErrorResponse) =>
            of(PickupActions.undoFailed({ errorCode: errorCode(error) })),
          ),
        );
      }),
    ),
  { functional: true },
);

export const showPickupUndoErrorEffect = createEffect(
  (actions$ = inject(Actions)) =>
    actions$.pipe(
      ofType(PickupActions.undoFailed),
      map(({ errorCode }) =>
        NotificationActions.show({
          variant: 'error',
          titleKey: 'app.pickup.undoErrorTitle',
          messageKey: `app.pickup.errors.${errorCode === 'PICKUP_NOT_DELIVERED' ? errorCode : 'REQUEST_FAILED'}`,
        }),
      ),
    ),
  { functional: true },
);

export const pickupEffects = {
  searchPickupEffect,
  clearPickupNotificationEffect,
  showPickupSearchErrorEffect,
  showFairgateUnavailableEffect,
  deliverPickupEffect,
  showPickupDeliveryErrorEffect,
  undoPickupEffect,
  showPickupUndoErrorEffect,
};
