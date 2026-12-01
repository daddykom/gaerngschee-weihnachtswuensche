import { AuthActions } from './auth.actions';
import { authReducer } from './auth.feature';
import { initialState, loggedOutState } from './auth.state';

describe('authReducer', () => {
  it('starts loading and clears the previous error on login', () => {
    const state = authReducer(
      { ...initialState, errorCode: 'INVALID_CREDENTIALS' },
      AuthActions.login({ email: 'user@example.com', password: 'secret' }),
    );

    expect(state).toMatchObject({
      form: { login: { email: 'user@example.com', password: 'secret' } },
      data: {
        email: null,
        fairgateUserExists: null,
        fairgateStatus: null,
        childrenCount: null,
        adultsCount: null,
        salutation: null,
        firstAccess: false,
      },
      loading: true,
      errorCode: null,
    });
  });

  it('stores the user and group after a successful login', () => {
    const state = authReducer(
      { ...initialState, loading: true },
      AuthActions.loginSuccess({
        userId: 'user-123',
        group: 'admin',
        requiredPasswordReset: false,
      }),
    );

    expect(state).toMatchObject({
      data: { userId: 'user-123', group: 'admin', requiredPasswordReset: false },
      loading: false,
      errorCode: null,
    });
  });

  it('stores the error code after a failed login', () => {
    const state = authReducer(
      { ...initialState, loading: true },
      AuthActions.loginFailure({ errorCode: 'INVALID_CREDENTIALS' }),
    );

    expect(state).toMatchObject({
      data: {
        userId: null,
        group: null,
        requiredPasswordReset: false,
        email: null,
      },
      loading: false,
      errorCode: 'INVALID_CREDENTIALS',
    });
  });

  it('clears authentication data on logout', () => {
    const state = authReducer(
      {
        ...initialState,
        data: { ...initialState.data, userId: 'user-123', group: 'admin' },
      },
      AuthActions.logoutRequested(),
    );

    expect(state).toEqual(loggedOutState);
  });

  it('stores registration login data and resets its loading state', () => {
    const loading = authReducer(
      initialState,
      AuthActions.registrationLogin({ token: 'registration-token' }),
    );
    expect(loading.registrationLoginLoading).toBe(true);

    const state = authReducer(
      loading,
      AuthActions.registrationLoginSuccess({
        userId: 'client-1',
        email: 'client@example.com',
        group: 'wunschbesteller',
        firstAccess: true,
        fairgateUserExists: true,
        childrenCount: 2,
        adultsCount: 2,
        salutation: 'Hallo',
      }),
    );
    expect(state).toMatchObject({
      data: {
        userId: 'client-1',
        group: 'wunschbesteller',
        email: 'client@example.com',
        fairgateUserExists: true,
        childrenCount: 2,
        adultsCount: 2,
        salutation: 'Hallo',
        firstAccess: true,
      },
      registrationLoginLoading: false,
      registrationLoginErrorCode: null,
    });
  });

  it('stores registration and password change errors', () => {
    const registration = authReducer(
      { ...initialState, registrationLoginLoading: true },
      AuthActions.registrationLoginFailure({ errorCode: 'TOKEN_EXPIRED' }),
    );
    expect(registration).toMatchObject({
      data: { userId: null, group: null },
      registrationLoginLoading: false,
      registrationLoginErrorCode: 'TOKEN_EXPIRED',
    });

    const changing = authReducer(initialState, AuthActions.passwordChange({ password: 'secret' }));
    expect(changing).toMatchObject({ passwordChangeLoading: true });
    const failed = authReducer(
      changing,
      AuthActions.passwordChangeFailure({ errorCode: 'WEAK_PASSWORD' }),
    );
    expect(failed).toMatchObject({
      passwordChangeLoading: false,
      passwordChangeErrorCode: 'WEAK_PASSWORD',
    });
    const changed = authReducer(
      { ...failed, data: { ...failed.data, requiredPasswordReset: true } },
      AuthActions.passwordChangeSuccess(),
    );
    expect(changed).toMatchObject({
      data: { requiredPasswordReset: false },
      passwordChangeLoading: false,
      passwordChangeErrorCode: null,
    });
  });
});
