import { HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { catchError, exhaustMap, filter, map, of, withLatestFrom } from 'rxjs';
import { OrderStatus } from '../../shared/models/order.model';
import { OrderService } from '../../shared/services/order.service';
import { AuthActions } from '../auth/auth.actions';
import { NotificationActions } from '../notification/notification.actions';
import { OrderActions } from './order.actions';
import { orderFeature } from './order.feature';

export const loadOrderEffect = createEffect(
  (actions$ = inject(Actions), orderService = inject(OrderService)) =>
    actions$.pipe(
      ofType(OrderActions.load),
      exhaustMap(() =>
        orderService.loadOverview().pipe(
          map((overview) => OrderActions.loadSuccess({ overview })),
          catchError((error: HttpErrorResponse) =>
            of(
              OrderActions.loadFailure({
                errorCode:
                  typeof error.error?.error?.code === 'string'
                    ? error.error.error.code
                    : 'ORDER_LOAD_FAILED',
              }),
            ),
          ),
        ),
      ),
    ),
  { functional: true },
);

export const saveOrderEffect = createEffect(
  (actions$ = inject(Actions), orderService = inject(OrderService)) =>
    actions$.pipe(
      ofType(OrderActions.save, OrderActions.draftSaveClicked),
      exhaustMap((action) =>
        orderService
          .save(
            action.form,
            action.type === OrderActions.draftSaveClicked.type ? 'draft' : 'submit',
          )
          .pipe(
            map((result) => OrderActions.saveSuccess({ result })),
            catchError((error: HttpErrorResponse) =>
              of(
                OrderActions.saveFailure({
                  errorCode:
                    typeof error.error?.error?.code === 'string'
                      ? error.error.error.code
                      : 'ORDER_SAVE_FAILED',
                }),
              ),
            ),
          ),
      ),
    ),
  { functional: true },
);

export const logoutAfterOrderSaveEffect = createEffect(
  (actions$ = inject(Actions)) =>
    actions$.pipe(
      ofType(OrderActions.saveSuccess),
      filter(({ result }) => result.status !== 'draft'),
      map(({ result }) =>
        AuthActions.logoutRequestedWithRedirect({
          target: `/bestellung/bestaetigung?status=${result.status}`,
        }),
      ),
    ),
  { functional: true },
);

export const orderFairgateNotificationEffect = createEffect(
  (actions$ = inject(Actions), store = inject(Store)) =>
    actions$.pipe(
      ofType(OrderActions.pageEntered),
      withLatestFrom(
        store.select(orderFeature.selectStatus),
        store.select(orderFeature.selectData),
      ),
      filter(([, status]) => status === 'loaded'),
      map(([, , data]) => {
        const order = data.order;
        const status = order?.status;
        const feedback = order?.adminNotes ?? '';
        if (status === 'changes_requested' || (status === 'draft' && feedback.trim() !== '')) {
          return NotificationActions.show({
            variant: 'warning',
            titleKey: 'app.order.status.changes_requested.title',
            messageKey:
              feedback.trim() !== ''
                ? 'app.order.status.changes_requested.messageWithFeedback'
                : 'app.order.status.changes_requested.message',
            params: { feedback },
            preserveOnRoutes: ['/bestellung'],
          });
        }
        const canEdit =
          status === undefined || ['draft', 'changes_requested'].includes(status as OrderStatus);
        if (status !== undefined && !canEdit) {
          return NotificationActions.show({
            variant: 'info',
            titleKey: `app.order.status.${status}.title`,
            messageKey: `app.order.status.${status}.message`,
            preserveOnRoutes: ['/bestellung'],
          });
        }

        return data.fairgateUserExists
          ? NotificationActions.show({
              variant: 'info',
              titleKey: 'app.order.fairgate.validTitle',
              messageKey: 'app.order.fairgate.validMessage',
              preserveOnRoutes: ['/bestellung'],
            })
          : NotificationActions.show({
              variant: 'warning',
              titleKey: 'app.order.fairgate.manualTitle',
              messageKey: 'app.order.fairgate.manualMessage',
              preserveOnRoutes: ['/bestellung'],
            });
      }),
    ),
  { functional: true },
);

export const orderSaveSuccessNotificationEffect = createEffect(
  (actions$ = inject(Actions)) =>
    actions$.pipe(
      ofType(OrderActions.saveSuccess),
      map(({ result }) =>
        result.status === 'draft'
          ? NotificationActions.show({
              variant: 'success',
              titleKey: 'app.order.notifications.draftSavedTitle',
              messageKey: 'app.order.notifications.draftSaved',
              preserveOnRoutes: ['/bestellung'],
            })
          : NotificationActions.show({
              variant: 'success',
              titleKey: 'app.order.confirmation.releasedTitle',
              messageKey: 'app.order.confirmation.releasedMessage',
              preserveOnRoutes: ['/bestellung/bestaetigung'],
            }),
      ),
    ),
  { functional: true },
);

export const orderLoadFailureNotificationEffect = createEffect(
  (actions$ = inject(Actions)) =>
    actions$.pipe(
      ofType(OrderActions.loadFailure),
      map(() =>
        NotificationActions.show({
          variant: 'error',
          titleKey: 'app.order.notifications.loadErrorTitle',
          messageKey: 'app.order.notifications.loadError',
          preserveOnRoutes: ['/bestellung'],
        }),
      ),
    ),
  { functional: true },
);

export const orderSaveFailureNotificationEffect = createEffect(
  (actions$ = inject(Actions)) =>
    actions$.pipe(
      ofType(OrderActions.saveFailure),
      map(({ errorCode }) =>
        NotificationActions.show({
          variant: 'error',
          titleKey: 'app.order.notifications.saveErrorTitle',
          messageKey: `app.order.notifications.errors.${errorCode}`,
          preserveOnRoutes: ['/bestellung'],
        }),
      ),
    ),
  { functional: true },
);

export const orderEffects = {
  loadOrderEffect,
  saveOrderEffect,
  logoutAfterOrderSaveEffect,
  orderFairgateNotificationEffect,
  orderSaveSuccessNotificationEffect,
  orderLoadFailureNotificationEffect,
  orderSaveFailureNotificationEffect,
};
