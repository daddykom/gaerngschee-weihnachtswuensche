import { createFeature, createReducer, on } from '@ngrx/store';
import { AuthActions } from '../auth/auth.actions';
import { initialState, PasswordResetState } from './password-reset.state';

export const passwordResetFeature = createFeature({
  name: 'passwordReset',
  reducer: createReducer<PasswordResetState>(
    initialState,
    on(AuthActions.passwordResetFormChanged, (state, { changes }) => ({
      ...state,
      form: {
        ...state.form,
        request: changes.request
          ? { ...state.form.request, ...changes.request }
          : state.form.request,
        reset: changes.reset ? { ...state.form.reset, ...changes.reset } : state.form.reset,
      },
    })),
    on(AuthActions.passwordResetRequest, (state) => ({
      ...state,
      requestStatus: 'loading',
      data: { ...state.data, requestSent: false },
    })),
    on(AuthActions.passwordResetRequestSuccess, (state) => ({
      ...state,
      requestStatus: 'success',
      data: { ...state.data, requestSent: true },
    })),
    on(AuthActions.passwordResetRequestFailure, (state) => ({
      ...state,
      requestStatus: 'error',
    })),
    on(AuthActions.passwordReset, (state) => ({ ...state, resetStatus: 'loading' })),
    on(AuthActions.passwordResetSuccess, (state) => ({ ...state, resetStatus: 'success' })),
    on(AuthActions.passwordResetFailure, (state) => ({ ...state, resetStatus: 'error' })),
  ),
});

export const {
  selectForm,
  selectData,
  selectRequestStatus: selectPasswordResetRequestStatus,
  selectResetStatus: selectPasswordResetResetStatus,
} = passwordResetFeature;

export const selectPasswordResetRequestLoading = (state: {
  passwordReset: PasswordResetState;
}): boolean => state.passwordReset.requestStatus === 'loading';

export const selectPasswordResetLoading = (state: { passwordReset: PasswordResetState }): boolean =>
  state.passwordReset.resetStatus === 'loading';
