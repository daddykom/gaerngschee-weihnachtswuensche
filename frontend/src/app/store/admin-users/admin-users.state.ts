import { UserGroup } from '../../shared/models/frontend-config.model';
import { AdminUser } from '../../shared/services/admin-users.service';

export interface AdminUserFilters {
  email: string;
  group: UserGroup | '';
}

export interface AdminUserForm {
  email: string;
  group: UserGroup;
  requiredPasswordReset: boolean;
}

export interface AdminUsersForm {
  filters: AdminUserFilters;
  editor: AdminUserForm;
}

export interface AdminUsersData {
  users: AdminUser[];
  selectedUser: AdminUser | null;
}

export interface AdminUsersState {
  form: AdminUsersForm;
  data: AdminUsersData;
  detailStatus: 'initial' | 'loading' | 'loaded' | 'error';
  loadStatus: 'initial' | 'loading' | 'loaded' | 'error';
  saveStatus: 'initial' | 'loading' | 'success' | 'error';
  errorCode: string | null;
  detailErrorCode: string | null;
}

export const initialState: AdminUsersState = {
  form: {
    filters: { email: '', group: '' },
    editor: { email: '', group: 'user', requiredPasswordReset: false },
  },
  data: { users: [], selectedUser: null },
  detailStatus: 'initial',
  loadStatus: 'initial',
  saveStatus: 'initial',
  errorCode: null,
  detailErrorCode: null,
};
