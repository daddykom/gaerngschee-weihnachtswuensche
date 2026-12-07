import { ChangeDetectionStrategy, Component, effect, inject, linkedSignal } from '@angular/core';
import { form, required, validate } from '@angular/forms/signals';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute } from '@angular/router';
import { Store } from '@ngrx/store';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { authFeature } from '../../../../store/auth/auth.feature';
import { PickupActions } from '../../../../store/pickup/pickup.actions';
import { pickupFeature } from '../../../../store/pickup/pickup.feature';
import { PickupViewComponent } from '../../components/pickup-view/pickup-view';

@Component({
  selector: 'app-pickup-container',
  imports: [PickupViewComponent],
  templateUrl: './pickup-container.html',
  styleUrl: './pickup-container.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PickupContainerComponent {
  private readonly store = inject(Store);
  private readonly route = inject(ActivatedRoute);
  private readonly dialog = inject(MatDialog);
  readonly storeForm = this.store.selectSignal(pickupFeature.selectForm);
  readonly data = this.store.selectSignal(pickupFeature.selectData);
  readonly authData = this.store.selectSignal(authFeature.selectData);
  readonly formModel = linkedSignal(() => this.storeForm());
  readonly searchForm = form(this.formModel, (schema) => {
    required(schema.orderNumber);
    validate(schema.orderNumber, ({ value }) => {
      const number = value().trim();
      if (value() === '') return undefined;
      return /^[1-9][0-9]{0,9}$/.test(number) && Number(number) <= 2147483647
        ? undefined
        : { kind: 'format' };
    });
  });

  constructor() {
    effect(() => {
      const formValue = this.formModel();
      const storeValue = this.storeForm();
      if (
        formValue.orderNumber !== storeValue.orderNumber ||
        formValue.token !== storeValue.token
      ) {
        this.store.dispatch(PickupActions.formChanged({ changes: formValue }));
      }
    });

    const token = this.route.snapshot.paramMap.get('token');
    if (token) {
      this.store.dispatch(PickupActions.formChanged({ changes: { token } }));
      this.store.dispatch(PickupActions.searchSubmitted({ kind: 'token', value: token }));
    }
  }

  search(): void {
    if (this.searchForm().valid()) {
      this.store.dispatch(
        PickupActions.searchSubmitted({
          kind: 'orderNumber',
          value: this.formModel().orderNumber.trim(),
        }),
      );
    }
  }

  deliver(): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'app.pickup.deliverTitle',
        message: 'app.pickup.identityQuestion',
        confirmLabel: 'app.pickup.deliver',
        cancelLabel: 'app.pickup.cancel',
      },
    });
    dialogRef.afterClosed().subscribe((confirmed) => {
      if (confirmed === true) {
        this.store.dispatch(PickupActions.deliveryRequested());
      }
    });
  }

  undo(): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'app.pickup.undoTitle',
        message: 'app.pickup.undoQuestion',
        confirmLabel: 'app.pickup.undo',
        cancelLabel: 'app.pickup.cancel',
      },
    });
    dialogRef.afterClosed().subscribe((confirmed) => {
      if (confirmed === true) {
        this.store.dispatch(PickupActions.undoRequested());
      }
    });
  }
}
