import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { email, form, FormField, maxLength, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { Store } from '@ngrx/store';
import { TranslatePipe } from '@ngx-translate/core';
import { ControlErrorComponent } from '../../../../shared/components/control-error/control-error';
import { inputLimits } from '../../../../shared/constants/input-limits';
import { AuthActions } from '../../../../store/auth/auth.actions';
import {
  passwordResetFeature,
  selectPasswordResetRequestLoading,
} from '../../../../store/password-reset/password-reset.feature';

@Component({
  selector: 'app-password-reset-request',
  imports: [MatInputModule, MatButtonModule, FormField, TranslatePipe, ControlErrorComponent],
  templateUrl: './password-reset-request.component.html',
  styleUrl: './password-reset-request.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class PasswordResetRequestComponent {
  private readonly store = inject(Store);
  readonly loading = this.store.selectSignal(selectPasswordResetRequestLoading);
  readonly sent = computed(
    () => this.store.selectSignal(passwordResetFeature.selectData)().requestSent,
  );
  private readonly formState = this.store.selectSignal(passwordResetFeature.selectForm);
  readonly storeForm = computed(() => this.formState().request);
  readonly model = signal({ email: '' });
  readonly passwordResetRequestForm = form(this.model, (schema) => {
    required(schema.email);
    email(schema.email);
    maxLength(schema.email, inputLimits.email);
  });

  constructor() {
    let initialized = false;
    let previousEmail = '';
    effect(() => {
      const storeForm = this.storeForm();
      if (!initialized && storeForm !== undefined) {
        this.model.set({ email: storeForm.email });
        previousEmail = storeForm.email;
        initialized = true;
      }
    });
    effect(() => {
      if (!initialized) {
        return;
      }
      const email = this.model().email;
      if (email !== previousEmail) {
        this.store.dispatch(
          AuthActions.passwordResetFormChanged({ changes: { request: { email } } }),
        );
        previousEmail = email;
      }
    });
  }

  onSubmit(): void {
    if (!this.passwordResetRequestForm().valid()) {
      this.passwordResetRequestForm.email().markAsTouched();
      return;
    }

    this.store.dispatch(
      AuthActions.passwordResetRequest({ email: this.storeForm()?.email ?? this.model().email }),
    );
  }
}
