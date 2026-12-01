import { createFeature, createReducer, createSelector, on } from '@ngrx/store';
import { AdminUsersActions } from './admin-users.actions';
import { AdminUsersState, initialState } from './admin-users.state';

export const adminUsersFeature = createFeature({
  name: 'adminUsers',
  reducer: createReducer<AdminUsersState>(
    initialState,
    on(AdminUsersActions.formLoaded, (state, { form }) => ({
      ...state,
      form: { ...state.form, editor: form },
    })),
    on(AdminUsersActions.formChanged, (state, { changes }) => ({
      ...state,
      form: { ...state.form, ...changes },
    })),
    on(AdminUsersActions.load, (state) => ({
      ...state,
      loadStatus: 'loading',
      errorCode: null,
    })),
    on(AdminUsersActions.loadSuccess, (state, { users }) => ({
      ...state,
      data: { ...state.data, users },
      loadStatus: 'loaded',
    })),
    on(AdminUsersActions.loadFailure, (state, { errorCode }) => ({
      ...state,
      loadStatus: 'error',
      errorCode,
    })),
    on(AdminUsersActions.loadUser, AdminUsersActions.loadProfile, (state) => ({
      ...state,
      data: { ...state.data, selectedUser: null },
      detailStatus: 'loading',
      detailErrorCode: null,
    })),
    on(AdminUsersActions.loadUserSuccess, (state, { user }) => ({
      ...state,
      data: { ...state.data, selectedUser: user },
      detailStatus: 'loaded',
    })),
    on(AdminUsersActions.loadUserFailure, (state, { errorCode }) => ({
      ...state,
      detailStatus: 'error',
      detailErrorCode: errorCode,
    })),
    on(
      AdminUsersActions.create,
      AdminUsersActions.update,
      AdminUsersActions.updateProfile,
      AdminUsersActions.delete,
      AdminUsersActions.sendPasswordReset,
      (state) => ({
        ...state,
        saveStatus: 'loading',
        errorCode: null,
      }),
    ),
    on(AdminUsersActions.createSuccess, (state, { user }) => ({
      ...state,
      data: { ...state.data, users: [user, ...state.data.users] },
      saveStatus: 'success',
    })),
    on(AdminUsersActions.updateSuccess, (state, { user }) => ({
      ...state,
      data: {
        ...state.data,
        selectedUser: user,
        users: state.data.users.map((current) => (current.id === user.id ? user : current)),
      },
      saveStatus: 'success',
    })),
    on(AdminUsersActions.updateProfileSuccess, (state, { user }) => ({
      ...state,
      data: {
        ...state.data,
        selectedUser: user,
        users: state.data.users.map((current) => (current.id === user.id ? user : current)),
      },
      saveStatus: 'success',
    })),
    on(AdminUsersActions.deleteSuccess, (state, { userId }) => ({
      ...state,
      data: {
        ...state.data,
        users: state.data.users.filter((user) => user.id !== userId),
      },
      saveStatus: 'success',
    })),
    on(
      AdminUsersActions.createFailure,
      AdminUsersActions.updateFailure,
      AdminUsersActions.updateProfileFailure,
      AdminUsersActions.deleteFailure,
      AdminUsersActions.sendPasswordResetFailure,
      (state, action) => ({
        ...state,
        saveStatus: 'error',
        errorCode: action.errorCode,
      }),
    ),
  ),
  extraSelectors: ({ selectData, selectForm }) => ({
    selectFilteredUsers: createSelector(selectData, selectForm, (data, form) => {
      const email = form.filters.email.trim().toLowerCase();
      return data.users.filter(
        (user) =>
          user.email.toLowerCase().includes(email) &&
          (form.filters.group === '' || user.group === form.filters.group),
      );
    }),
  }),
});

export const {
  name: adminUsersFeatureName,
  reducer: adminUsersReducer,
  selectFilteredUsers: selectAdminUsersFilteredUsers,
  selectForm,
  selectData,
  selectDetailStatus: selectAdminUsersDetailStatus,
  selectLoadStatus: selectAdminUsersLoadStatus,
  selectSaveStatus: selectAdminUsersSaveStatus,
} = adminUsersFeature;

export const selectAdminUsersLoading = (state: { adminUsers: AdminUsersState }): boolean =>
  state.adminUsers.loadStatus === 'loading';

export const selectAdminUsersSaving = (state: { adminUsers: AdminUsersState }): boolean =>
  state.adminUsers.saveStatus === 'loading';

export const selectAdminUsersDetailLoading = (state: { adminUsers: AdminUsersState }): boolean =>
  state.adminUsers.detailStatus === 'loading';
