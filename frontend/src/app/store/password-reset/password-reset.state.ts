export interface PasswordResetForm {
  request: { email: string };
  reset: { newPassword: string; passwordConfirmation: string };
}

export type PasswordResetFormChanges = {
  request?: Partial<PasswordResetForm['request']>;
  reset?: Partial<PasswordResetForm['reset']>;
};

export interface PasswordResetData {
  requestSent: boolean;
}

export interface PasswordResetState {
  form: PasswordResetForm;
  data: PasswordResetData;
  requestStatus: 'initial' | 'loading' | 'success' | 'error';
  resetStatus: 'initial' | 'loading' | 'success' | 'error';
}

export const initialState: PasswordResetState = {
  form: {
    request: { email: '' },
    reset: { newPassword: '', passwordConfirmation: '' },
  },
  data: { requestSent: false },
  requestStatus: 'initial',
  resetStatus: 'initial',
};
