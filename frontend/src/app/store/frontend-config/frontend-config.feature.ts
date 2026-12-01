import { createFeature, createReducer, on } from '@ngrx/store';
import { FrontendConfigActions } from './frontend-config.actions';
import { FrontendConfigForm, FrontendConfigState, initialState } from './frontend-config.state';

export const frontendConfigFeature = createFeature({
  name: 'frontendConfig',
  reducer: createReducer<FrontendConfigState>(
    initialState,
    on(FrontendConfigActions.load, (state) => ({
      ...state,
      loadStatus: 'loading',
      errorCode: null,
    })),
    on(FrontendConfigActions.loadSuccess, (state, { configs }) => ({
      ...state,
      data: { ...state.data, configs },
      form: configs.reduce<FrontendConfigForm>(
        (form, config) => ({
          ...form,
          [config.id]: Array.isArray(config.value) ? [...config.value] : (config.value ?? ''),
        }),
        {},
      ),
      loadStatus: 'success',
    })),
    on(FrontendConfigActions.loadFailure, (state, { errorCode }) => ({
      ...state,
      loadStatus: 'error',
      errorCode,
    })),
    on(FrontendConfigActions.formChanged, (state, { changes }) => ({
      ...state,
      form: Object.fromEntries(
        Object.entries({ ...state.form, ...changes }).filter(([, value]) => value !== undefined),
      ) as FrontendConfigForm,
    })),
    on(FrontendConfigActions.save, (state) => ({
      ...state,
      saveStatus: 'loading',
      errorCode: null,
    })),
    on(FrontendConfigActions.saveSuccess, (state, { configs }) => ({
      ...state,
      data: { ...state.data, configs },
      form: configs.reduce<FrontendConfigForm>(
        (form, config) => ({
          ...form,
          [config.id]: Array.isArray(config.value) ? [...config.value] : (config.value ?? ''),
        }),
        {},
      ),
      saveStatus: 'success',
    })),
    on(FrontendConfigActions.saveFailure, (state, { errorCode }) => ({
      ...state,
      saveStatus: 'error',
      errorCode,
    })),
    on(FrontendConfigActions.loadPublic, (state) => ({
      ...state,
      publicStatus: 'loading',
      publicErrorCode: null,
    })),
    on(FrontendConfigActions.loadPublicSuccess, (state, { configs }) => ({
      ...state,
      data: { ...state.data, publicConfigs: configs },
      publicStatus: 'loaded',
      publicErrorCode: null,
    })),
    on(FrontendConfigActions.loadPublicFailure, (state, { errorCode }) => ({
      ...state,
      publicStatus: 'error',
      publicErrorCode: errorCode,
    })),
  ),
});

export const {
  name: frontendConfigFeatureName,
  reducer: frontendConfigReducer,
  selectForm,
  selectData,
  selectLoadStatus: selectFrontendConfigLoadStatus,
  selectSaveStatus: selectFrontendConfigSaveStatus,
  selectPublicStatus: selectFrontendPublicConfigStatus,
  selectPublicErrorCode: selectFrontendPublicConfigErrorCode,
} = frontendConfigFeature;

export const selectFrontendConfigLoading = (state: {
  frontendConfig: FrontendConfigState;
}): boolean => state.frontendConfig.loadStatus === 'loading';

export const selectFrontendConfigSaving = (state: {
  frontendConfig: FrontendConfigState;
}): boolean => state.frontendConfig.saveStatus === 'loading';
