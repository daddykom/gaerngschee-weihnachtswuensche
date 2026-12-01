import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { form, FormField, maxLength, minLength, required, validate } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { TranslatePipe } from '@ngx-translate/core';
import { ControlErrorComponent } from '../../../../shared/components/control-error/control-error';
import { inputLimits } from '../../../../shared/constants/input-limits';
import { AuthActions } from '../../../../store/auth/auth.actions';
import {
  passwordResetFeature,
  selectPasswordResetLoading,
} from '../../../../store/password-reset/password-reset.feature';

@Component({
  selector: 'app-password-reset',
  imports: [MatInputModule, MatButtonModule, FormField, TranslatePipe, ControlErrorComponent],
  templateUrl: './password-reset.component.html',
  styleUrl: './password-reset.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class PasswordResetComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly store = inject(Store);
  readonly token = this.route.snapshot.queryParamMap.get('token') ?? '';
  readonly email = this.route.snapshot.queryParamMap.get('email') ?? '';
  readonly loading = this.store.selectSignal(selectPasswordResetLoading);
  private readonly formState = this.store.selectSignal(passwordResetFeature.selectForm);
  readonly storeForm = computed(() => this.formState().reset);
  readonly model = signal({ newPassword: '', passwordConfirmation: '' });
  private readonly newPasswordInput = viewChild<ElementRef<HTMLInputElement>>('newPasswordInput');
  private readonly passwordConfirmationInput = viewChild<ElementRef<HTMLInputElement>>(
    'passwordConfirmationInput',
  );
  readonly passwordResetForm = form(this.model, (schema) => {
    required(schema.newPassword);
    minLength(schema.newPassword, inputLimits.minimumPasswordLength);
    maxLength(schema.newPassword, inputLimits.password);
    required(schema.passwordConfirmation);
    minLength(schema.passwordConfirmation, inputLimits.minimumPasswordLength);
    maxLength(schema.passwordConfirmation, inputLimits.password);
    validate(schema.passwordConfirmation, ({ valueOf }) =>
      valueOf(schema.newPassword) === valueOf(schema.passwordConfirmation)
        ? undefined
        : { kind: 'passwordsDoNotMatch' },
    );
  });

  constructor() {
    let initialized = false;
    let previousModel = { newPassword: '', passwordConfirmation: '' };
    effect(() => {
      const storeForm = this.storeForm();
      if (!initialized && storeForm !== undefined) {
        this.model.set({ ...storeForm });
        previousModel = { ...storeForm };
        initialized = true;
      }
    });
    effect(() => {
      if (!initialized) {
        return;
      }
      const currentModel = this.model();
      const changes: Partial<typeof currentModel> = {};
      if (currentModel.newPassword !== previousModel.newPassword) {
        changes.newPassword = currentModel.newPassword;
      }
      if (currentModel.passwordConfirmation !== previousModel.passwordConfirmation) {
        changes.passwordConfirmation = currentModel.passwordConfirmation;
      }
      if (Object.keys(changes).length > 0) {
        this.store.dispatch(AuthActions.passwordResetFormChanged({ changes: { reset: changes } }));
        previousModel = { ...currentModel };
      }
    });
    if (this.token) {
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {},
        replaceUrl: true,
      });
    }
  }

  onSubmit(): void {
    if (!this.token || !this.passwordResetForm().valid()) {
      this.passwordResetForm().markAsTouched();
      this.passwordResetForm.newPassword().markAsTouched();
      this.passwordResetForm.passwordConfirmation().markAsTouched();
      this.focusFirstInvalidField();
      return;
    }

    this.store.dispatch(
      AuthActions.passwordReset({
        token: this.token,
        password: this.storeForm()?.newPassword ?? this.model().newPassword,
      }),
    );
  }

  private focusFirstInvalidField(): void {
    const input = !this.passwordResetForm.newPassword().valid()
      ? this.newPasswordInput()
      : this.passwordConfirmationInput();
    const element = input?.nativeElement;
    if (!element) {
      return;
    }

    element.focus({ preventScroll: true });
    element.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  }
}
