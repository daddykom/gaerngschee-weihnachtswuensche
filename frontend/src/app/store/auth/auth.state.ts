import { FairgateStatus } from '../../shared/models/fairgate.model';
import { UserGroup } from '../../shared/models/frontend-config.model';
import { loadPersistedAuthState } from '../../shared/services/auth-storage';

const persistedAuth = loadPersistedAuthState();

export interface AuthState {
  form: AuthForm;
  data: AuthData;
  loading: boolean;
  emailCheckLoading: boolean;
  emailCheckMode: 'password' | 'email_sent' | 'info' | null;
  emailCheckErrorCode: string | null;
  passwordChangeLoading: boolean;
  passwordChangeErrorCode: string | null;
  errorCode: string | null;
  registrationLoginLoading: boolean;
  registrationLoginErrorCode: string | null;
  sessionWarningVisible: boolean;
  sessionRefreshLoading: boolean;
}

export interface AuthForm {
  login: { email: string; password: string };
  passwordChange: { newPassword: string; passwordConfirmation: string };
}

export type AuthFormChanges = {
  login?: Partial<AuthForm['login']>;
  passwordChange?: Partial<AuthForm['passwordChange']>;
};

export interface AuthData {
  userId: string | null;
  group: UserGroup | null;
  requiredPasswordReset: boolean;
  emailCheckEmail: string | null;
  emailCheckYear: number | null;
  firstAccess: boolean;
  fairgateUserExists: boolean | null;
  fairgateStatus: FairgateStatus | null;
  childrenCount: number | null;
  adultsCount: number | null;
  salutation: string | null;
  sessionExpiresAt: string | null;
  sessionSecondsRemaining: number | null;
  email: string | null;
}

export const initialState: AuthState = {
  form: {
    login: { email: '', password: '' },
    passwordChange: { newPassword: '', passwordConfirmation: '' },
  },
  data: {
    userId: persistedAuth.userId ?? null,
    group: persistedAuth.group ?? null,
    requiredPasswordReset: false,
    emailCheckEmail: null,
    emailCheckYear: null,
    firstAccess: false,
    fairgateUserExists: persistedAuth.fairgateUserExists ?? null,
    fairgateStatus: persistedAuth.fairgateStatus ?? null,
    childrenCount: persistedAuth.childrenCount ?? null,
    adultsCount: persistedAuth.adultsCount ?? null,
    salutation: persistedAuth.salutation ?? null,
    sessionExpiresAt: null,
    sessionSecondsRemaining: null,
    email: persistedAuth.email ?? null,
  },
  loading: false,
  emailCheckLoading: false,
  emailCheckMode: null,
  emailCheckErrorCode: null,
  passwordChangeLoading: false,
  passwordChangeErrorCode: null,
  errorCode: null,
  registrationLoginLoading: false,
  registrationLoginErrorCode: null,
  sessionWarningVisible: false,
  sessionRefreshLoading: false,
};

export const loggedOutState: AuthState = {
  ...initialState,
  data: {
    ...initialState.data,
    userId: null,
    group: null,
    requiredPasswordReset: false,
    firstAccess: false,
    fairgateUserExists: null,
    fairgateStatus: null,
    childrenCount: null,
    adultsCount: null,
    salutation: null,
    sessionExpiresAt: null,
    sessionSecondsRemaining: null,
    email: null,
  },
  sessionWarningVisible: false,
  sessionRefreshLoading: false,
};
