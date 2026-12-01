import {
  afterRenderEffect,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { email, form, FormField, maxLength, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckbox, MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import { TranslatePipe } from '@ngx-translate/core';
import { ControlErrorComponent } from '../../../../shared/components/control-error/control-error';
import { InfoBoxComponent } from '../../../../shared/components/info-box/info-box';
import { inputLimits } from '../../../../shared/constants/input-limits';
import { FulfillerWish } from '../../../../shared/models/fulfiller-order.model';
import { frontendConfigFeature } from '../../../../store/frontend-config/frontend-config.feature';
import { FulfillerOrdersActions } from '../../../../store/fulfiller-orders/fulfiller-orders.actions';
import {
  fulfillerOrdersFeature,
  selectFulfillerReservationErrorCode,
  selectFulfillerReservationStatus,
} from '../../../../store/fulfiller-orders/fulfiller-orders.feature';

@Component({
  selector: 'app-fulfiller-reservation-dialog',
  imports: [
    ControlErrorComponent,
    FormField,
    InfoBoxComponent,
    MatButtonModule,
    MatCheckboxModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
    TranslatePipe,
  ],
  templateUrl: './fulfiller-reservation-dialog.html',
  styleUrl: './fulfiller-reservation-dialog.scss',
})
export class FulfillerReservationDialog {
  private readonly store = inject(Store);
  private readonly dialogRef = inject(MatDialogRef<FulfillerReservationDialog>);
  private readonly errorMessage = viewChild<ElementRef<HTMLElement>>('errorMessage');
  private readonly emailInput = viewChild<ElementRef<HTMLInputElement>>('emailInput');
  private readonly privacyCheckbox = viewChild(MatCheckbox);
  private readonly privacyField = viewChild<ElementRef<HTMLElement>>('privacyField');
  readonly wish = inject<FulfillerWish>(MAT_DIALOG_DATA);
  private readonly featureForm = this.store.selectSignal(fulfillerOrdersFeature.selectForm);
  private readonly storeForm = computed(() => this.featureForm().reservation);
  private readonly configData = this.store.selectSignal(frontendConfigFeature.selectData);
  readonly status = this.store.selectSignal(selectFulfillerReservationStatus);
  readonly errorCode = this.store.selectSignal(selectFulfillerReservationErrorCode);
  readonly model = signal({ email: '', privacyAccepted: false });
  readonly form = form(this.model, (schema) => {
    required(schema.email);
    email(schema.email);
    maxLength(schema.email, inputLimits.email);
    required(schema.privacyAccepted);
  });
  readonly handoverDate = computed(() => this.configValue('fulfiller_handover_date'));
  readonly handoverTime = computed(() => this.configValue('fulfiller_handover_time'));
  readonly handoverLocation = computed(() => this.configValue('fulfiller_handover_location'));

  constructor() {
    let initialized = false;
    let previous = this.model();
    effect(() => {
      const stored = this.storeForm();
      if (!initialized) {
        this.model.set({ email: stored.email, privacyAccepted: stored.privacyAccepted });
        previous = this.model();
        initialized = true;
      }
    });
    effect(() => {
      if (!initialized) return;
      const current = this.model();
      if (
        current.email !== previous.email ||
        current.privacyAccepted !== previous.privacyAccepted
      ) {
        this.store.dispatch(
          FulfillerOrdersActions.formChanged({
            changes: { reservation: { ...this.storeForm(), ...current } },
          }),
        );
        previous = current;
      }
    });
    effect(() => {
      if (this.status() === 'success') {
        this.dialogRef.close();
      }
    });
    afterRenderEffect({
      write: () => {
        const error = this.errorMessage()?.nativeElement;
        if (this.status() !== 'error' || !error) return;

        error.focus({ preventScroll: true });
        error.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
      },
    });
  }

  submit(): void {
    this.form.email().markAsTouched();
    this.form.privacyAccepted().markAsTouched();
    if (this.status() === 'loading') return;
    if (!this.form().valid()) {
      this.focusFirstInvalidField();
      return;
    }

    untracked(() => this.store.dispatch(FulfillerOrdersActions.reservationSubmitted()));
  }

  private focusFirstInvalidField(): void {
    if (!this.form.email().valid()) {
      const input = this.emailInput()?.nativeElement;
      input?.focus({ preventScroll: true });
      input?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      return;
    }

    this.privacyCheckbox()?.focus();
    this.privacyField()?.nativeElement.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  }

  private configValue(variableName: string): string {
    const config = this.configData().publicConfigs.find(
      (candidate) => candidate.variableName === variableName,
    );
    return typeof config?.value === 'string' ? config.value : '';
  }
}
