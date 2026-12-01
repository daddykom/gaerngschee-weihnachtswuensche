export interface StartForm {
  email: string;
  privacyAccepted: boolean;
  language: string;
}

export interface StartData {
  sent: boolean | null;
}

export interface StartState {
  status: 'initial' | 'loading' | 'success' | 'error';
  errorCode: string | null;
  form: StartForm;
  data: StartData;
}

export const initialState: StartState = {
  status: 'initial',
  errorCode: null,
  form: { email: '', privacyAccepted: false, language: 'de' },
  data: { sent: null },
};
