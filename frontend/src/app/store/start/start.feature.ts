import { createFeature, createReducer, on } from '@ngrx/store';
import { StartActions } from './start.actions';
import { initialState, StartState } from './start.state';

export const startFeature = createFeature({
  name: 'start',
  reducer: createReducer<StartState>(
    initialState,
    on(StartActions.formChanged, (state, { changes }) => ({
      ...state,
      form: { ...state.form, ...changes },
    })),
    on(StartActions.submit, (state, { email, language }) => ({
      ...state,
      status: 'loading',
      data: { ...state.data, sent: null },
      form: { ...state.form, email, language },
    })),
    on(StartActions.submitSuccess, (state, { sent }) => ({
      ...state,
      status: 'success',
      data: { ...state.data, sent },
    })),
    on(StartActions.submitFailure, (state, { errorCode }) => ({
      ...state,
      status: 'error',
      data: { ...state.data, sent: false },
      errorCode,
    })),
  ),
});

export const {
  name: startFeatureName,
  reducer: startReducer,
  selectStartState,
  selectStatus: selectStartStatus,
  selectForm,
  selectData,
} = startFeature;

export const selectStartLoading = (state: { start: StartState }): boolean =>
  state.start.status === 'loading';
