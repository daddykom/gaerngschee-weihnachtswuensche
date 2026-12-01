import { AdminUser } from '../../shared/services/admin-users.service';
import { AdminUsersActions } from './admin-users.actions';
import { adminUsersFeature } from './admin-users.feature';
import { initialState } from './admin-users.state';

describe('admin user filters', () => {
  const users: AdminUser[] = (['admin', 'user', 'wunschbesteller', 'wunscherfueller'] as const).map(
    (group) => ({
      id: group,
      email: `${group}@example.com`,
      group,
      required_password_reset: false,
      created_at: null,
      updated_at: null,
    }),
  );
  const data = { ...initialState.data, users };

  it('shows all groups with empty filters', () => {
    expect(adminUsersFeature.selectFilteredUsers.projector(data, initialState.form)).toEqual(users);
  });

  it('matches email substrings ignoring case and surrounding whitespace', () => {
    expect(
      adminUsersFeature.selectFilteredUsers.projector(data, {
        filters: { email: '  ADMIN@EXAMPLE  ', group: '' },
        editor: initialState.form.editor,
      }),
    ).toEqual([users[0]]);
  });

  it.each(['admin', 'user', 'wunschbesteller', 'wunscherfueller'] as const)(
    'filters the %s group',
    (group) => {
      expect(
        adminUsersFeature.selectFilteredUsers.projector(data, {
          filters: { email: '', group },
          editor: initialState.form.editor,
        }),
      ).toEqual(users.filter((user) => user.group === group));
    },
  );

  it('combines both filters and returns no results for a mismatch', () => {
    expect(
      adminUsersFeature.selectFilteredUsers.projector(data, {
        filters: { email: '@example.com', group: 'wunschbesteller' },
        editor: initialState.form.editor,
      }),
    ).toEqual([users[2]]);
    expect(
      adminUsersFeature.selectFilteredUsers.projector(data, {
        filters: { email: 'admin', group: 'user' },
        editor: initialState.form.editor,
      }),
    ).toEqual([]);
  });

  it('updates only changed fields immutably and retains filters when the list reloads', () => {
    const state = adminUsersFeature.reducer(
      initialState,
      AdminUsersActions.formChanged({ changes: { filters: { email: 'example', group: '' } } }),
    );
    const filtered = adminUsersFeature.reducer(
      state,
      AdminUsersActions.formChanged({
        changes: { filters: { email: 'example', group: 'user' } },
      }),
    );
    expect(filtered.form.filters).toEqual({ email: 'example', group: 'user' });
    expect(initialState.form.filters).toEqual({ email: '', group: '' });
    expect(
      adminUsersFeature.reducer(filtered, AdminUsersActions.loadSuccess({ users })).form.filters,
    ).toEqual(filtered.form.filters);
  });
});
