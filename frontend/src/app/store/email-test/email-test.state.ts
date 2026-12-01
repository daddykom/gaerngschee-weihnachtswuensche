export interface EmailTestField {
  key: string;
  type: 'text' | 'textarea' | 'url' | 'email' | 'number';
  required: boolean;
}

export interface EmailTestTemplate {
  id: string;
  fields: EmailTestField[];
}

export interface EmailTestForm {
  recipient: string;
  template: string;
  parameters: Record<string, string>;
}

export interface EmailTestData {
  templates: EmailTestTemplate[];
}

export interface EmailTestState {
  status: 'initial' | 'loading' | 'loaded' | 'sending' | 'sent' | 'error';
  form: EmailTestForm;
  data: EmailTestData;
  errorCode: string | null;
}

export const initialState: EmailTestState = {
  status: 'initial',
  form: { recipient: '', template: '', parameters: {} },
  data: { templates: [] },
  errorCode: null,
};
