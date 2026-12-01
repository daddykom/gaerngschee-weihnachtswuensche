import { createFeature, createReducer, on } from '@ngrx/store';
import { AuthActions } from './auth.actions';
import { AuthState, initialState, loggedOutState } from './auth.state';
import { SessionActions } from './session.actions';

export const authFeature = createFeature({
  name: 'auth',
  reducer: createReducer<AuthState>(
    initialState,
    on(AuthActions.formChanged, (state, { changes }) => ({
      ...state,
      form: {
        ...state.form,
        login: changes.login ? { ...state.form.login, ...changes.login } : state.form.login,
        passwordChange: changes.passwordChange
          ? { ...state.form.passwordChange, ...changes.passwordChange }
          : state.form.passwordChange,
      },
    })),
    on(AuthActions.login, (state, { email, password }) => ({
      ...state,
      form: { ...state.form, login: { email, password } },
      loading: true,
      errorCode: null,
      data: {
        ...state.data,
        email: null,
        fairgateUserExists: null,
        fairgateStatus: null,
        childrenCount: null,
        adultsCount: null,
        salutation: null,
        firstAccess: false,
      },
    })),
    on(AuthActions.checkEmail, (state) => ({
      ...state,
      emailCheckLoading: true,
      emailCheckMode: null,
      emailCheckErrorCode: null,
      data: { ...state.data, emailCheckEmail: null, emailCheckYear: null },
    })),
    on(AuthActions.checkEmailSuccess, (state, { email, mode, processingYear }) => ({
      ...state,
      emailCheckLoading: false,
      emailCheckMode: mode,
      emailCheckErrorCode: null,
      data: { ...state.data, emailCheckEmail: email, emailCheckYear: processingYear },
    })),
    on(AuthActions.checkEmailFailure, (state, { errorCode }) => ({
      ...state,
      emailCheckLoading: false,
      emailCheckMode: null,
      emailCheckErrorCode: errorCode,
      data: { ...state.data, emailCheckEmail: null },
    })),
    on(AuthActions.loginSuccess, (state, { userId, group, requiredPasswordReset, email }) => ({
      ...state,
      loading: false,
      errorCode: null,
      data: {
        ...state.data,
        userId,
        group,
        requiredPasswordReset,
        email: email ?? state.data.email,
        firstAccess: false,
      },
    })),
    on(AuthActions.loginFailure, (state, { errorCode }) => ({
      ...state,
      loading: false,
      errorCode,
      data: {
        ...state.data,
        userId: null,
        group: null,
        requiredPasswordReset: false,
        email: null,
        fairgateUserExists: null,
        fairgateStatus: null,
        childrenCount: null,
        adultsCount: null,
        salutation: null,
      },
    })),
    on(AuthActions.registrationLogin, (state) => ({
      ...state,
      registrationLoginLoading: true,
      registrationLoginErrorCode: null,
    })),
    on(AuthActions.registrationLoginSuccess, (state, result) => ({
      ...state,
      registrationLoginLoading: false,
      registrationLoginErrorCode: null,
      data: {
        ...state.data,
        userId: result.userId,
        email: result.email,
        group: result.group,
        fairgateUserExists: result.fairgateUserExists,
        fairgateStatus: result.fairgateStatus ?? null,
        childrenCount: result.childrenCount,
        adultsCount: result.adultsCount,
        salutation: result.salutation,
        firstAccess: result.firstAccess,
      },
    })),
    on(AuthActions.registrationLoginFailure, (state, { errorCode }) => ({
      ...state,
      registrationLoginLoading: false,
      registrationLoginErrorCode: errorCode,
      data: {
        ...state.data,
        userId: null,
        group: null,
        fairgateUserExists: null,
        fairgateStatus: null,
        childrenCount: null,
        adultsCount: null,
        salutation: null,
        firstAccess: false,
      },
    })),
    on(AuthActions.passwordChangeSuccess, (state) => ({
      ...state,
      passwordChangeLoading: false,
      passwordChangeErrorCode: null,
      data: { ...state.data, requiredPasswordReset: false, firstAccess: false },
    })),
    on(AuthActions.passwordChange, (state) => ({
      ...state,
      passwordChangeLoading: true,
      passwordChangeErrorCode: null,
    })),
    on(AuthActions.passwordChangeFailure, (state, { errorCode }) => ({
      ...state,
      passwordChangeLoading: false,
      passwordChangeErrorCode: errorCode,
    })),
    on(AuthActions.logoutRequested, () => loggedOutState),
    on(AuthActions.logoutRequestedWithRedirect, () => loggedOutState),
    on(SessionActions.statusLoaded, (state, { expiresAt, secondsRemaining }) => ({
      ...state,
      data: {
        ...state.data,
        sessionExpiresAt: expiresAt,
        sessionSecondsRemaining: secondsRemaining,
      },
      sessionWarningVisible: secondsRemaining <= 60,
    })),
    on(SessionActions.refreshRequested, (state) => ({ ...state, sessionRefreshLoading: true })),
    on(SessionActions.refreshSucceeded, (state, { expiresAt, secondsRemaining }) => ({
      ...state,
      data: {
        ...state.data,
        sessionExpiresAt: expiresAt,
        sessionSecondsRemaining: secondsRemaining,
      },
      sessionWarningVisible: false,
      sessionRefreshLoading: false,
    })),
    on(SessionActions.refreshFailed, (state) => ({ ...state, sessionRefreshLoading: false })),
    on(SessionActions.countdownStarted, (state) => ({ ...state, sessionWarningVisible: true })),
    on(SessionActions.countdownTick, (state, { secondsRemaining }) => ({
      ...state,
      data: { ...state.data, sessionSecondsRemaining: secondsRemaining },
    })),
    on(SessionActions.countdownStopped, (state) => ({ ...state, sessionWarningVisible: false })),
  ),
});

export const {
  name: authFeatureName,
  reducer: authReducer,
  selectAuthState,
  selectForm,
  selectData,
  selectPasswordChangeLoading: selectAuthPasswordChangeLoading,
  selectPasswordChangeErrorCode: selectAuthPasswordChangeErrorCode,
  selectLoading: selectAuthLoading,
  selectErrorCode: selectAuthErrorCode,
  selectRegistrationLoginLoading: selectAuthRegistrationLoginLoading,
  selectRegistrationLoginErrorCode: selectAuthRegistrationLoginErrorCode,
  selectSessionWarningVisible: selectAuthSessionWarningVisible,
  selectSessionRefreshLoading: selectAuthSessionRefreshLoading,
} = authFeature;

export const selectAuthUserId = (state: { auth: AuthState }) => state.auth.data.userId;
export const selectAuthGroup = (state: { auth: AuthState }) => state.auth.data.group;
export const selectAuthRequiredPasswordReset = (state: { auth: AuthState }) =>
  state.auth.data.requiredPasswordReset;
export const selectAuthEmailCheckLoading = authFeature.selectEmailCheckLoading;
export const selectAuthEmailCheckMode = authFeature.selectEmailCheckMode;
export const selectAuthEmailCheckEmail = (state: { auth: AuthState }) =>
  state.auth.data.emailCheckEmail;
export const selectAuthEmailCheckYear = (state: { auth: AuthState }) =>
  state.auth.data.emailCheckYear;
export const selectAuthEmailCheckErrorCode = authFeature.selectEmailCheckErrorCode;
export const selectAuthFirstAccess = (state: { auth: AuthState }) => state.auth.data.firstAccess;
export const selectAuthFairgateUserExists = (state: { auth: AuthState }) =>
  state.auth.data.fairgateUserExists;
export const selectAuthFairgateStatus = (state: { auth: AuthState }) =>
  state.auth.data.fairgateStatus;
export const selectAuthChildrenCount = (state: { auth: AuthState }) =>
  state.auth.data.childrenCount;
export const selectAuthAdultsCount = (state: { auth: AuthState }) => state.auth.data.adultsCount;
export const selectAuthSalutation = (state: { auth: AuthState }) => state.auth.data.salutation;
export const selectAuthSessionExpiresAt = (state: { auth: AuthState }) =>
  state.auth.data.sessionExpiresAt;
export const selectAuthSessionSecondsRemaining = (state: { auth: AuthState }) =>
  state.auth.data.sessionSecondsRemaining;
export const selectAuthEmail = (state: { auth: AuthState }) => state.auth.data.email;
